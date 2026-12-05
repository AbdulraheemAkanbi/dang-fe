import { CURRENT_ADMIN } from "@/config/current-admin";
import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { REASON_LABEL } from "@/features/moderation/data/mock";
import type { ReportReason } from "@/features/moderation/types";
import {
  adminStore,
  auditStore,
  deletionStore,
  generalStore,
  inviteStore,
  ME_ID,
  MEMBER_COUNT,
  OPENING_TABS,
  person,
  recordAudit,
  ROLE_LABEL,
  safetyStore,
  TIMEZONES,
} from "../data/mock";
import type {
  AdminAudit,
  AdminAuditFilters,
  AdminAuditPerson,
  AdminList,
  AdminRole,
  AuditEntry,
  AuditFilters,
  AuditList,
  CrisisResource,
  DataOverview,
  ExportPart,
  ExportRange,
  AuditSection,
  GeneralSettings,
  Invite,
  ReportReasonSetting,
  SafetySettings,
} from "../types";

const SECTIONS: AuditSection[] = ["general", "safety", "admins", "data", "directory"];

/** Lagos-midnight-based start of a range, matching the main audit log. */
function rangeStart(range: AuditFilters["range"], now: number) {
  if (range === "all") return 0;
  if (range === "today") return now - (now % DAY) - 3_600_000;
  return now - (range === "7d" ? 7 : 30) * DAY;
}

function auditPerson(id: string): AdminAuditPerson {
  if (id === ME_ID)
    return { id, name: CURRENT_ADMIN.name, email: "admin@dangcommunity.com", avatarUrl: person(ME_ID)?.avatarUrl, role: "admin", joinedAt: "2025-03-01T09:00:00.000Z", lastActiveAt: null };
  const a = adminStore.find((x) => x.id === id);
  if (!a) throw new ApiError(404, "Admin not found");
  return { id: a.id, name: a.name, email: a.email, avatarUrl: a.avatarUrl, role: a.role, joinedAt: a.joinedAt, lastActiveAt: a.lastActiveAt };
}

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = 86_400_000;

const GENERAL_LABEL: Partial<Record<keyof GeneralSettings, string>> = {
  communityName: "the community name",
  description: "the one line description",
  supportEmail: "the support email",
  timezone: "the home time zone",
  openingTab: "the opening tab",
  welcomeMessage: "the welcome message",
  tooltips: "the tooltips tour",
  guidelines: "the community guidelines",
};

function show(key: keyof GeneralSettings, v: unknown): string {
  if (key === "timezone") return TIMEZONES.find((t) => t.value === v)?.label ?? String(v);
  if (key === "openingTab") return OPENING_TABS.find((t) => t.value === v)?.label ?? String(v);
  if (typeof v === "boolean") return v ? "On" : "Off";
  return String(v);
}

const SENSITIVITY = { off: "Off", low: "Low", medium: "Medium", high: "High" } as const;

function findAdmin(id: string) {
  const a = adminStore.find((x) => x.id === id);
  if (!a) throw new ApiError(404, "Admin not found");
  return a;
}
function findInvite(id: string) {
  const i = inviteStore.find((x) => x.id === id);
  if (!i) throw new ApiError(404, "Invite not found");
  return i;
}

export const settingsService = {
  /* ---------------- General ---------------- */

  async getGeneral(): Promise<GeneralSettings> {
    if (!isMockMode) return apiRequest<GeneralSettings>("/settings/general");
    await delay(200);
    return { ...generalStore };
  },

  async updateGeneral(patch: Partial<GeneralSettings>): Promise<GeneralSettings> {
    if (!isMockMode) return apiRequest<GeneralSettings>("/settings/general", { method: "PATCH", body: patch });
    await delay(300);
    if (patch.supportEmail !== undefined && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(patch.supportEmail)) throw new ApiError(422, "That doesn’t look like an email address.");
    if (patch.communityName !== undefined && patch.communityName.trim().length < 2) throw new ApiError(422, "The community needs a name.");
    for (const [k, v] of Object.entries(patch) as Array<[keyof GeneralSettings, never]>) {
      const before = generalStore[k];
      if (before === v) continue;
      const long = k === "welcomeMessage" || k === "guidelines";
      recordAudit({
        area: "settings",
        icon: "settings",
        title: k === "tooltips" ? `Turned ${v ? "on" : "off"} the tooltips tour` : k === "guidelines" ? "Updated the community guidelines" : `Changed ${GENERAL_LABEL[k] ?? k}`,
        change: long ? "Edited the text" : `${show(k, before)} to ${show(k, v)}`,
      });
      (generalStore as unknown as Record<string, unknown>)[k] = v;
    }
    if (patch.guidelines !== undefined) {
      generalStore.guidelinesUpdatedAt = new Date().toISOString();
      generalStore.guidelinesUpdatedBy = "you";
    }
    return { ...generalStore };
  },

  /* ---------------- Admin users ---------------- */

  async listAdmins(search: string, role: AdminRole | ""): Promise<AdminList> {
    if (!isMockMode) return apiRequest<AdminList>("/settings/admins", { query: { search, role } });
    await delay();
    const q = search.trim().toLowerCase();
    const match = (s: string) => !q || s.toLowerCase().includes(q);
    const active = adminStore.filter((a) => (match(a.name) || match(a.email)) && (!role || a.role === role));
    const invited = inviteStore.filter((i) => (match(i.email) || match(i.name)) && (!role || i.role === role));
    const roleCounts = { "": adminStore.length + inviteStore.length } as AdminList["roleCounts"];
    for (const r of ["owner", "admin", "moderator", "editor"] as const)
      roleCounts[r] = adminStore.filter((a) => a.role === r).length + inviteStore.filter((i) => i.role === r).length;
    return { active, invited: [...invited].sort((a, b) => b.invitedAt.localeCompare(a.invitedAt)), roleCounts, now: Date.now() };
  },

  async invite(name: string, email: string, role: Invite["role"]): Promise<Invite> {
    if (!isMockMode) return apiRequest<Invite>("/settings/admins/invites", { method: "POST", body: { name, email, role } });
    await delay(400);
    const n = name.trim().replace(/\s+/g, " ");
    if (n.length < 2) throw new ApiError(422, "Add their full name.");
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new ApiError(422, "That doesn’t look like an email address.");
    if (adminStore.some((a) => a.email.toLowerCase() === e)) throw new ApiError(409, "That person is already an admin.");
    if (inviteStore.some((i) => i.email.toLowerCase() === e)) throw new ApiError(409, "They already have an invite. Resend it from the Invited tab.");
    const inv: Invite = { id: createId(), name: n, email: e, role, invitedAt: new Date().toISOString(), invitedById: "me" };
    inviteStore.unshift(inv);
    recordAudit({ area: "admins", icon: "admin", title: "Invited an admin", change: `${n} (${e}) as ${ROLE_LABEL[role]}` });
    return inv;
  },

  async changeRole(kind: "admin" | "invite", id: string, role: Exclude<AdminRole, "owner">): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/settings/admins/${kind}/${id}/role`, { method: "POST", body: { role } });
    await delay(300);
    const target = kind === "admin" ? findAdmin(id) : findInvite(id);
    if (target.role === "owner") throw new ApiError(403, "The owner’s role cannot be changed from here.");
    const before = target.role;
    if (before === role) return;
    target.role = role;
    const name = kind === "admin" ? (target as { name: string }).name : (target as Invite).name;
    recordAudit({ area: "admins", icon: "role", title: "Changed a role", change: `${name}, ${ROLE_LABEL[before]} to ${ROLE_LABEL[role]}` });
  },

  async removeAdmin(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/settings/admins/${id}`, { method: "DELETE" });
    await delay(300);
    const a = findAdmin(id);
    if (a.role === "owner") throw new ApiError(403, "The owner cannot be removed.");
    adminStore.splice(adminStore.indexOf(a), 1);
    recordAudit({ area: "admins", icon: "admin", title: "Removed an admin", change: `${a.name}, was ${ROLE_LABEL[a.role]}`, danger: true });
  },

  async resendInvite(id: string): Promise<Invite> {
    if (!isMockMode) return apiRequest<Invite>(`/settings/admins/invites/${id}/resend`, { method: "POST" });
    await delay(300);
    const i = findInvite(id);
    i.invitedAt = new Date().toISOString();
    recordAudit({ area: "admins", icon: "admin", title: "Resent an invite", change: i.email });
    return { ...i };
  },

  async cancelInvite(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/settings/admins/invites/${id}`, { method: "DELETE" });
    await delay(300);
    const i = findInvite(id);
    inviteStore.splice(inviteStore.indexOf(i), 1);
    recordAudit({ area: "admins", icon: "admin", title: "Cancelled an invite", change: i.email });
  },

  /* ---------------- Safety ---------------- */

  async getSafety(): Promise<SafetySettings> {
    if (!isMockMode) return apiRequest<SafetySettings>("/settings/safety");
    await delay(200);
    return { ...safetyStore, resources: safetyStore.resources.map((r) => ({ ...r })), reasons: safetyStore.reasons.map((r) => ({ ...r })) };
  },

  async saveResource(id: CrisisResource["id"], v: Pick<CrisisResource, "name" | "contact" | "hours">): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/settings/safety/resources/${id}`, { method: "PUT", body: v });
    await delay(300);
    const r = safetyStore.resources.find((x) => x.id === id);
    if (!r) throw new ApiError(404, "Resource not found");
    const first = !r.name;
    Object.assign(r, { name: v.name.trim(), contact: v.contact.trim(), hours: v.hours.trim() });
    recordAudit({ area: "settings", icon: "settings", title: first ? "Added a support line" : "Changed a support line", change: `${r.region} · ${r.name}` });
  },

  async updateSafety(patch: Partial<Pick<SafetySettings, "sensitivity" | "alertAdminId" | "alsoAlertOwner">>): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/settings/safety", { method: "PATCH", body: patch });
    await delay(250);
    if (patch.sensitivity && patch.sensitivity !== safetyStore.sensitivity) {
      recordAudit({ area: "settings", icon: "settings", title: "Changed automatic flagging", change: `${SENSITIVITY[safetyStore.sensitivity]} to ${SENSITIVITY[patch.sensitivity]}` });
      safetyStore.sensitivity = patch.sensitivity;
    }
    if (patch.alertAdminId && patch.alertAdminId !== safetyStore.alertAdminId) {
      recordAudit({ area: "settings", icon: "settings", title: "Changed who gets crisis alerts", change: `${person(safetyStore.alertAdminId)?.name} to ${person(patch.alertAdminId)?.name}` });
      safetyStore.alertAdminId = patch.alertAdminId;
    }
    if (patch.alsoAlertOwner !== undefined && patch.alsoAlertOwner !== safetyStore.alsoAlertOwner) {
      recordAudit({ area: "settings", icon: "settings", title: `Turned ${patch.alsoAlertOwner ? "on" : "off"} alerts to Ifedayo`, change: patch.alsoAlertOwner ? "Off to On" : "On to Off" });
      safetyStore.alsoAlertOwner = patch.alsoAlertOwner;
    }
  },

  async saveReasons(reasons: ReportReasonSetting[]): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/settings/safety/reasons", { method: "PUT", body: reasons });
    await delay(250);
    for (const r of reasons) {
      const before = safetyStore.reasons.find((x) => x.id === r.id);
      if (before && before.label !== r.label) {
        recordAudit({ area: "settings", icon: "settings", title: "Renamed a report reason", change: `${before.label} to ${r.label}` });
        // Moderation reads its labels from here, so the rename shows on reports already raised.
        if (r.id in REASON_LABEL) REASON_LABEL[r.id as ReportReason] = r.label;
      }
    }
    const moved = reasons.map((r) => r.id).join() !== safetyStore.reasons.map((r) => r.id).join();
    if (moved) recordAudit({ area: "settings", icon: "settings", title: "Reordered report reasons", change: reasons.map((r) => r.label).join(", ") });
    safetyStore.reasons = reasons.map((r) => ({ ...r }));
  },

  /* ---------------- Data ---------------- */

  async getData(): Promise<DataOverview> {
    if (!isMockMode) return apiRequest<DataOverview>("/settings/data");
    await delay(200);
    const last = auditStore.find((e) => e.area === "exports");
    return {
      members: MEMBER_COUNT,
      lastExport: last ? { at: last.at, byId: last.whoId, members: MEMBER_COUNT } : null,
      deletions: deletionStore.map((d) => ({ ...d })),
    };
  },

  async exportEverything(o: { parts: ExportPart[]; format: "csv" | "json"; range: ExportRange; rangeLabel: string }): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/settings/data/export", { method: "POST", body: o });
    await delay(900);
    recordAudit({
      area: "exports",
      icon: "export",
      title: o.parts.length === 4 ? "Exported all member data" : "Exported member data",
      change: `${o.format.toUpperCase()} · ${MEMBER_COUNT.toLocaleString("en-NG")} members${o.range === "all" ? "" : ` · ${o.rangeLabel}`}`,
    });
  },

  async completeErasure(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/settings/data/deletions/${id}/complete`, { method: "POST" });
    await delay(600);
    const d = deletionStore.find((x) => x.id === id);
    if (!d) throw new ApiError(404, "Request not found");
    if (d.status === "done") throw new ApiError(409, "Already erased.");
    d.status = "done";
    d.completedAt = new Date().toISOString();
    recordAudit({
      area: "deletions",
      icon: "delete",
      title: "Completed a deletion request",
      change: `${d.name} · all data removed`,
      danger: true,
      detail: "Profile, posts, replies, messages and business profile deleted. Payment records kept for 6 years. Anonymous posts left up.",
    });
  },

  async recordMemberExport(name: string): Promise<void> {
    if (!isMockMode) return;
    recordAudit({ area: "exports", icon: "export", title: "Exported one member’s data", change: `${name} · before erasure` });
  },

  /* ---------------- Audit log ---------------- */

  async listAudit(f: AuditFilters): Promise<AuditList> {
    if (!isMockMode) return apiRequest<AuditList>("/settings/audit", { query: { ...f } });
    await delay();
    const now = Date.now();
    const start = rangeStart(f.range, now);
    const q = f.search.trim().toLowerCase();
    const base = auditStore.filter(
      (e) => new Date(e.at).getTime() >= start && (!q || [e.title, e.change, person(e.whoId)?.name ?? ""].some((v) => v.toLowerCase().includes(q)))
    );
    const byWho = base.filter((e) => !f.whoId || e.whoId === f.whoId);
    const byArea = base.filter((e) => f.area === "all" || e.area === f.area);
    const areaCounts = { all: byWho.length } as AuditList["areaCounts"];
    for (const a of ["settings", "admins", "directory", "exports", "deletions"] as const) areaCounts[a] = byWho.filter((e) => e.area === a).length;
    const whoCounts: Record<string, number> = { "": byArea.length };
    for (const e of byArea) whoCounts[e.whoId] = (whoCounts[e.whoId] ?? 0) + 1;
    const rows = byWho.filter((e) => f.area === "all" || e.area === f.area).sort((a, b) => b.at.localeCompare(a.at));
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return { items: rows.slice((page - 1) * f.pageSize, page * f.pageSize), page, pageSize: f.pageSize, totalItems: rows.length, totalPages, areaCounts, whoCounts, now };
  },

  /** One admin's entries: "Everything Ifedayo has changed". */
  async adminAudit(id: string, f: AdminAuditFilters): Promise<AdminAudit> {
    if (!isMockMode) return apiRequest<AdminAudit>(`/settings/audit/admins/${id}`, { query: { ...f } });
    await delay();
    const now = Date.now();
    const admin = auditPerson(id);
    const theirs = auditStore.filter((e) => e.whoId === id);
    const start = rangeStart(f.range, now);
    const q = f.search.trim().toLowerCase();
    const base = theirs.filter((e) => new Date(e.at).getTime() >= start && (!q || [e.id, e.title, e.change].some((v) => v.toLowerCase().includes(q))));
    const sectionCounts = { all: base.length } as AdminAudit["sectionCounts"];
    for (const s of SECTIONS) sectionCounts[s] = base.filter((e) => e.section === s).length;
    const rows = base.filter((e) => f.section === "all" || e.section === f.section).sort((a, b) => b.at.localeCompare(a.at));
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      admin,
      stats: {
        total: theirs.length,
        last30: theirs.filter((e) => now - new Date(e.at).getTime() < 30 * DAY).length,
        sensitive: theirs.filter((e) => e.danger).length,
        unmasks: theirs.filter((e) => e.icon === "unmask").length,
      },
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      sectionCounts,
      now,
    };
  },

  async allAdminAudit(id: string, f: Omit<AdminAuditFilters, "page" | "pageSize">): Promise<AuditEntry[]> {
    return (await settingsService.adminAudit(id, { ...f, page: 1, pageSize: 100_000 })).items;
  },

  async allAudit(f: Omit<AuditFilters, "page" | "pageSize">): Promise<AuditEntry[]> {
    return (await settingsService.listAudit({ ...f, page: 1, pageSize: 100_000 })).items;
  },
};
