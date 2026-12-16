import type {
  Business,
  BusinessFilters,
  BusinessList,
  MessageChannel,
  ServiceFilters,
  ServiceList,
  VerificationFilters,
  VerificationList,
} from "@/features/directory/types";
import { http } from "./core/http-client";
import { readAllPages } from "./core/paging";
import {
  businessListSchema,
  businessSchema,
  filtersSchema,
  mergeResultSchema,
  proofLinkSchema,
  reasonsSchema,
  requestSchema,
  SERVICE_STATUS_CODE,
  serviceListSchema,
  serviceSchema,
  STATE_CODE,
  statsSchema,
  verificationListSchema,
} from "./contracts/directory.contract";

/** `/admin/directory/*`: businesses, the verification queue and the services list. */

const BASE = "/admin/directory";
const enc = encodeURIComponent;

export const directoryService = {
  stats: () => http.get(`${BASE}/overview`, { schema: statsSchema }),
  filters: () => http.get(`${BASE}/filters`, { schema: filtersSchema }),
  reasons: () => http.get(`${BASE}/reasons`, { schema: reasonsSchema }),

  listBusinesses: (f: BusinessFilters): Promise<BusinessList> =>
    http.get(`${BASE}/businesses`, {
      query: { tab: f.scope, q: f.search.trim() || undefined, industry: f.industry || undefined, city: f.city || undefined, page: f.page, pageSize: f.pageSize },
      schema: businessListSchema,
    }),

  async getBusiness(id: string): Promise<Business & { now: number }> {
    const b = await http.get(`${BASE}/businesses/${enc(id)}`, { schema: businessSchema });
    return { ...b, now: Date.now() };
  },

  async listVerification(f: VerificationFilters): Promise<VerificationList> {
    const res = await http.get(`${BASE}/verifications`, {
      query: {
        status: STATE_CODE[f.state],
        q: f.search.trim() || undefined,
        industry: f.industry || undefined,
        waitingOverDays: f.waiting === "any" || f.state === "rejected" ? undefined : Number(f.waiting),
        page: f.page,
        pageSize: f.pageSize,
      },
      schema: verificationListSchema,
    });
    return { ...res, now: Date.now() };
  },

  /** A verification request, shaped as the business with the request in `verification`. */
  async getRequest(id: string): Promise<Business & { now: number }> {
    const b = await http.get(`${BASE}/verifications/${enc(id)}`, { schema: requestSchema });
    return { ...b, verification: b.verification ? { ...b.verification, id: b.verification.id || id } : undefined, now: Date.now() };
  },

  proofLink: (requestId: string) => http.get(`${BASE}/verifications/${enc(requestId)}/proof`, { schema: proofLinkSchema }),

  verify: (requestId: string) => http.post(`${BASE}/verifications/${enc(requestId)}/verify`),
  askForChanges: (requestId: string, reason: string, note: string) =>
    http.post(`${BASE}/verifications/${enc(requestId)}/request-changes`, { body: { reason, note } }),
  reject: (requestId: string, reason: string, note: string) => http.post(`${BASE}/verifications/${enc(requestId)}/reject`, { body: { reason, note } }),

  /** `note` is what the owner reads. */
  removeTick: (id: string, note: string) => http.post(`${BASE}/businesses/${enc(id)}/unverify`, { body: { note: note.trim() || undefined } }),
  archive: (id: string) => http.post(`${BASE}/businesses/${enc(id)}/archive`),
  restore: (id: string) => http.post(`${BASE}/businesses/${enc(id)}/restore`),
  remove: (id: string) => http.delete(`${BASE}/businesses/${enc(id)}`),
  messageOwner: (id: string, v: { channel: MessageChannel; subject: string; body: string }) =>
    http.post(`${BASE}/businesses/${enc(id)}/message`, { body: { channel: v.channel, subject: v.subject.trim(), body: v.body.trim() } }),

  /* ---------------- Services ---------------- */

  listServices: (f: ServiceFilters): Promise<ServiceList> =>
    http.get(`${BASE}/services`, {
      query: { status: SERVICE_STATUS_CODE[f.scope], q: f.search.trim() || undefined, category: f.category || undefined, page: f.page, pageSize: f.pageSize },
      schema: serviceListSchema,
    }),

  /** Merge targets: every official service (read 100 a page), A–Z. */
  async officialServices() {
    const { items } = await readAllPages((page) => http.get(`${BASE}/services`, { query: { status: "OFFICIAL", page, pageSize: 100 }, schema: serviceListSchema }));
    return [...items].sort((a, b) => a.name.localeCompare(b.name));
  },

  /** No endpoint lists the businesses on a service, so search the businesses for its name. */
  async businessesUsing(name: string): Promise<Business[]> {
    const res = await http.get(`${BASE}/businesses`, { query: { tab: "all", q: name.slice(0, 100), page: 1, pageSize: 50 }, schema: businessListSchema });
    const needle = name.toLowerCase();
    return res.items.filter((b) => b.services.some((s) => s.toLowerCase() === needle));
  },

  addService: (name: string, category: string) => http.post(`${BASE}/services`, { body: { name: name.trim(), category: category.trim() }, schema: serviceSchema }),
  updateService: (id: string, patch: { name?: string; category?: string }) =>
    http.patch(`${BASE}/services/${enc(id)}`, { body: { name: patch.name?.trim() || undefined, category: patch.category?.trim() || undefined }, schema: serviceSchema }),
  makeOfficial: (id: string, patch: { name?: string; category?: string }) =>
    http.post(`${BASE}/services/${enc(id)}/official`, { body: { name: patch.name?.trim() || undefined, category: patch.category?.trim() || undefined } }),
  retire: (id: string) => http.post(`${BASE}/services/${enc(id)}/retire`),
  unretire: (id: string) => http.post(`${BASE}/services/${enc(id)}/unretire`),
  /** Every business using `sourceIds` moves onto `targetId`, optionally renamed. */
  merge: (sourceIds: string[], targetId: string, name?: string) =>
    http.post(`${BASE}/services/merge`, { body: { sourceIds: sourceIds.filter((x) => x !== targetId), targetId, name: name?.trim() || undefined }, schema: mergeResultSchema }),
  deleteService: (id: string) => http.delete(`${BASE}/services/${enc(id)}`),
};
