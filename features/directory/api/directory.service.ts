import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { recordAudit } from "@/features/settings/data/mock";
import { businessStore, serviceStore } from "../data/mock";
import type {
  Business,
  BusinessFilters,
  BusinessList,
  BusinessScope,
  DirectoryStats,
  Service,
  ServiceFilters,
  ServiceList,
  VerificationFilters,
  VerificationList,
  VerificationState,
  WaitingFilter,
} from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = 86_400_000;

function find(id: string): Business {
  const b = businessStore.find((x) => x.id === id);
  if (!b) throw new ApiError(404, "Business not found");
  return b;
}
function findService(id: string): Service {
  const s = serviceStore.find((x) => x.id === id);
  if (!s) throw new ApiError(404, "Service not found");
  return s;
}

function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(page, totalPages);
  return { items: items.slice((p - 1) * pageSize, p * pageSize), page: p, pageSize, totalItems: items.length, totalPages };
}

const tally = <T,>(items: T[], key: (x: T) => string) => {
  const out: Record<string, number> = { "": items.length };
  for (const x of items) out[key(x)] = (out[key(x)] ?? 0) + 1;
  return out;
};

const matches = (b: Business, q: string) =>
  !q || [b.name, b.owner.name, b.industry, b.city, ...b.services].some((v) => v.toLowerCase().includes(q));

/** Days since the owner submitted (pending) or since we sent it back (needs changes). */
export const waitingDays = (b: Business, now: number) => {
  const v = b.verification;
  if (!v) return 0;
  return Math.floor((now - new Date(v.closedAt ?? v.submittedAt).getTime()) / DAY);
};

/** Businesses tab: rejected submissions were never listed, so they only appear under Verification. */
const listed = () => businessStore.filter((b) => b.status !== "rejected");

export const directoryService = {
  async getStats(): Promise<DirectoryStats> {
    if (!isMockMode) return apiRequest<DirectoryStats>("/directory/stats");
    await delay(200);
    const all = listed();
    return {
      businesses: all.length,
      businessesChange: 11,
      verified: all.filter((b) => b.status === "verified").length,
      verifiedChange: 8,
      waiting: businessStore.filter((b) => b.verification?.state === "pending").length,
      waitingChange: 3,
      views: 7240,
      viewsChange: 18,
      servicesCount: serviceStore.filter((s) => s.status !== "retired").length,
    };
  },

  async listBusinesses(f: BusinessFilters): Promise<BusinessList> {
    if (!isMockMode) return apiRequest<BusinessList>("/directory/businesses", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const all = listed();
    const searched = all.filter((b) => (f.scope === "all" || b.status === f.scope) && matches(b, q));
    const byCity = searched.filter((b) => !f.city || b.city === f.city);
    const byIndustry = searched.filter((b) => !f.industry || b.industry === f.industry);
    const rows = byCity.filter((b) => !f.industry || b.industry === f.industry).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    const scopeCounts = { all: all.length } as Record<BusinessScope, number>;
    for (const s of ["verified", "unverified", "archived"] as const) scopeCounts[s] = all.filter((b) => b.status === s).length;
    return {
      ...paginate(rows, f.page, f.pageSize),
      scopeCounts,
      industryCounts: tally(byCity, (b) => b.industry),
      cityCounts: tally(byIndustry, (b) => b.city),
    };
  },

  async listVerification(f: VerificationFilters): Promise<VerificationList> {
    if (!isMockMode) return apiRequest<VerificationList>("/directory/verification", { query: { ...f } });
    await delay();
    const now = Date.now();
    const q = f.search.trim().toLowerCase();
    const queue = businessStore.filter((b) => b.verification);
    const inState = queue.filter((b) => b.verification?.state === f.state && matches(b, q));
    const over = (b: Business, w: WaitingFilter) => w === "any" || waitingDays(b, now) > Number(w);
    const byWaiting = inState.filter((b) => over(b, f.waiting));
    const rows = byWaiting.filter((b) => !f.industry || b.industry === f.industry);
    const sorted =
      f.state === "rejected"
        ? rows.sort((a, b) => (b.verification?.closedAt ?? "").localeCompare(a.verification?.closedAt ?? ""))
        : rows.sort((a, b) => waitingDays(a, now) - waitingDays(b, now));
    const stateCounts = {} as Record<VerificationState, number>;
    for (const s of ["pending", "changes", "rejected"] as const) stateCounts[s] = queue.filter((b) => b.verification?.state === s).length;
    const byIndustry = inState.filter((b) => !f.industry || b.industry === f.industry);
    return {
      ...paginate(sorted, f.page, f.pageSize),
      stateCounts,
      industryCounts: tally(byWaiting, (b) => b.industry),
      waitingCounts: {
        any: byIndustry.length,
        "2": byIndustry.filter((b) => over(b, "2")).length,
        "5": byIndustry.filter((b) => over(b, "5")).length,
        "7": byIndustry.filter((b) => over(b, "7")).length,
      },
      now,
    };
  },

  async getBusiness(id: string): Promise<Business & { now: number }> {
    if (!isMockMode) return apiRequest(`/directory/businesses/${id}`);
    await delay(200);
    return { ...find(id), now: Date.now() };
  },

  async verify(id: string): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/verify`, { method: "POST" });
    await delay(400);
    const b = find(id);
    b.status = "verified";
    b.verification = undefined;
    recordAudit({ area: "directory", icon: "verify", title: "Verified a business", change: b.name });
    return { ...b };
  },

  async askForChanges(id: string, reason: string, note: string): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/changes`, { method: "POST", body: { reason, note } });
    await delay(400);
    const b = find(id);
    if (!b.verification) throw new ApiError(409, "Nothing to send back.");
    b.verification = { ...b.verification, state: "changes", checking: reason, closedAt: new Date().toISOString(), note };
    recordAudit({ area: "directory", icon: "directory", title: "Sent a business back for changes", change: `${b.name} · ${reason}` });
    return { ...b };
  },

  async reject(id: string, reason: string, note: string): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/reject`, { method: "POST", body: { reason, note } });
    await delay(400);
    const b = find(id);
    b.status = "rejected";
    b.verification = { checking: b.verification?.checking ?? "First submission", submittedAt: b.verification?.submittedAt ?? b.addedAt, state: "rejected", closedAt: new Date().toISOString(), note: reason };
    recordAudit({ area: "directory", icon: "directory", title: "Rejected a business", change: `${b.name} · ${reason}`, danger: true });
    return { ...b };
  },

  /** `note` is what the owner reads. */
  async removeTick(id: string, note: string): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/unverify`, { method: "POST", body: { note } });
    await delay(300);
    const b = find(id);
    b.status = "unverified";
    recordAudit({ area: "directory", icon: "directory", title: "Removed a verified tick", change: b.name });
    return { ...b };
  },

  /** Undo for "Sent back for changes": puts the submission back in the queue as it was. */
  async undoChanges(id: string, previous: NonNullable<Business["verification"]>): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/changes`, { method: "DELETE" });
    await delay(250);
    const b = find(id);
    b.verification = { ...previous };
    recordAudit({ area: "directory", icon: "directory", title: "Undid a send back", change: `${b.name} · back to ${previous.state === "pending" ? "pending" : "needs changes"}` });
    return { ...b };
  },

  async archive(id: string): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/archive`, { method: "POST" });
    await delay(300);
    const b = find(id);
    b.status = "archived";
    recordAudit({ area: "directory", icon: "directory", title: "Archived a business", change: b.name });
    return { ...b };
  },

  /** Restored profiles come back unverified; the tick has to be earned again. */
  async restore(id: string): Promise<Business> {
    if (!isMockMode) return apiRequest<Business>(`/directory/businesses/${id}/restore`, { method: "POST" });
    await delay(300);
    const b = find(id);
    b.status = "unverified";
    recordAudit({ area: "directory", icon: "directory", title: "Restored a business", change: b.name });
    return { ...b };
  },

  async remove(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/directory/businesses/${id}`, { method: "DELETE" });
    await delay(300);
    const i = businessStore.findIndex((b) => b.id === id);
    if (i < 0) throw new ApiError(404, "Business not found");
    recordAudit({ area: "directory", icon: "delete", title: "Deleted a business permanently", change: businessStore[i]!.name, danger: true });
    businessStore.splice(i, 1);
  },

  async messageOwner(id: string, message: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/directory/businesses/${id}/message`, { method: "POST", body: { message } });
    await delay(400);
    find(id);
  },

  /* ---------------- Services ---------------- */

  async listServices(f: ServiceFilters): Promise<ServiceList> {
    if (!isMockMode) return apiRequest<ServiceList>("/directory/services", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const inScope = serviceStore.filter((s) => s.status === f.scope && (!q || s.name.toLowerCase().includes(q)));
    const rows = inScope.filter((s) => !f.category || s.category === f.category);
    return {
      ...paginate(f.scope === "official" ? rows : [...rows].sort((a, b) => a.category.localeCompare(b.category)), f.page, f.pageSize),
      scopeCounts: {
        official: serviceStore.filter((s) => s.status === "official").length,
        suggested: serviceStore.filter((s) => s.status === "suggested").length,
      },
      categoryCounts: tally(inScope, (s) => s.category),
    };
  },

  async officialServices(): Promise<Service[]> {
    if (!isMockMode) return apiRequest<Service[]>("/directory/services/official");
    await delay(150);
    return serviceStore.filter((s) => s.status === "official").sort((a, b) => a.name.localeCompare(b.name));
  },

  async businessesUsing(serviceId: string): Promise<Business[]> {
    if (!isMockMode) return apiRequest<Business[]>(`/directory/services/${serviceId}/businesses`);
    await delay(200);
    const s = findService(serviceId);
    const word = s.name.split(" ")[0]!.toLowerCase();
    return listed()
      .filter((b) => b.services.some((x) => x.toLowerCase().includes(word)))
      .slice(0, s.uses);
  },

  async addService(name: string, category: string): Promise<Service> {
    if (!isMockMode) return apiRequest<Service>("/directory/services", { method: "POST", body: { name, category } });
    await delay(300);
    const clash = serviceStore.find((s) => s.status !== "retired" && s.name.toLowerCase() === name.trim().toLowerCase());
    if (clash) throw new ApiError(409, `“${clash.name}” already exists${clash.status === "suggested" ? " as a suggestion. Make it official instead" : ""}.`);
    const s: Service = { id: `svc-${Date.now().toString(36)}`, name: name.trim(), category, status: "official", uses: 0 };
    serviceStore.unshift(s);
    recordAudit({ area: "directory", icon: "directory", title: "Added a service", change: `${s.name} · ${s.category}` });
    return s;
  },

  async updateService(id: string, patch: { name?: string; category?: string; status?: Service["status"] }): Promise<Service> {
    if (!isMockMode) return apiRequest<Service>(`/directory/services/${id}`, { method: "PATCH", body: patch });
    await delay(300);
    const s = findService(id);
    if (patch.name) {
      const clash = serviceStore.find((x) => x.id !== id && x.status !== "retired" && x.name.toLowerCase() === patch.name?.trim().toLowerCase());
      if (clash) throw new ApiError(409, `“${clash.name}” already exists. Merge into it instead.`);
      s.name = patch.name.trim();
    }
    if (patch.category) s.category = patch.category;
    if (patch.status) s.status = patch.status;
    recordAudit({ area: "directory", icon: "directory", title: patch.status === "official" ? "Made a service official" : patch.status === "retired" ? "Retired a service" : "Changed a service", change: s.name });
    return { ...s };
  },

  /** Every business using `ids` moves onto `keepId`, which takes `name` and becomes official. */
  async merge(ids: string[], keepId: string, name: string): Promise<{ service: Service; moved: number }> {
    if (!isMockMode) return apiRequest(`/directory/services/merge`, { method: "POST", body: { ids, keepId, name } });
    await delay(400);
    const keep = findService(keepId);
    const others = ids.filter((id) => id !== keepId).map(findService);
    const moved = others.reduce((n, s) => n + s.uses, 0);
    keep.uses += moved;
    keep.name = name.trim() || keep.name;
    keep.status = "official";
    for (const s of others) serviceStore.splice(serviceStore.indexOf(s), 1);
    recordAudit({ area: "directory", icon: "merge", title: "Merged services", change: `${others.map((s) => s.name).join(", ")} into ${keep.name}` });
    return { service: { ...keep }, moved };
  },

  async deleteService(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/directory/services/${id}`, { method: "DELETE" });
    await delay(300);
    const s = findService(id);
    serviceStore.splice(serviceStore.indexOf(s), 1);
    recordAudit({ area: "directory", icon: "delete", title: s.status === "suggested" ? "Rejected a suggested service" : "Deleted a service", change: s.name });
  },
};
