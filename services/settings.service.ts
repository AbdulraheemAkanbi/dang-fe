import { z } from "zod";
import {
  adminAuditSchema,
  adminsPageSchema,
  auditPageSchema,
  crisisResourceListSchema,
  crisisResourceSchema,
  dataExportListSchema,
  dataExportSchema,
  erasurePageSchema,
  erasurePreviewSchema,
  generalSettingsSchema,
  inviteListSchema,
  inviteSchema,
  reportReasonListSchema,
  reportReasonSchema,
  safetySettingsSchema,
  type AdminAuditPage,
  type AdminInvite,
  type AdminsPage,
  type AuditPage,
  type AuditQuery,
  type CreateExportInput,
  type CrisisResource,
  type CrisisResourceInput,
  type DataExport,
  type ErasurePage,
  type ErasureStatus,
  type GeneralSettings,
  type GrantableRole,
  type PageQuery,
  type ReportReason,
  type SafetySettings,
  type UpdateGeneralInput,
  type UpdateSafetyInput,
  brandingSchema,
  crisisKeywordListSchema,
  crisisKeywordSchema,
  dataImportListSchema,
  dataImportSchema,
  exportEstimateSchema,
  importPreviewSchema,
  type Branding,
  type CrisisCategory,
  type CrisisKeyword,
  type CrisisKeywordInput,
  type DataImport,
  type ExportEstimate,
  type ExportSection,
  type ImportInput,
  type ImportSummary,
  type KeywordStrength,
  type UpdateBrandingInput,
} from "./contracts/settings.contract";
import type { StaffRole } from "./contracts/auth.contract";
import { http, type DownloadedFile } from "./core/http-client";

const id = (value: string) => encodeURIComponent(value);

/**
 * `/admin/settings`, `/admin/data` and `/admin/audit-log`: the admin's Settings screens.
 * Every change is written to the audit log by the API, so nothing here records it.
 */
export const settingsService = {
  /* ---------- General ---------- */

  general(signal?: AbortSignal): Promise<GeneralSettings> {
    return http.get("/admin/settings/general", { signal, schema: generalSettingsSchema });
  },

  /** Send only what changed. */
  updateGeneral(input: UpdateGeneralInput): Promise<GeneralSettings> {
    return http.patch("/admin/settings/general", { body: input, schema: generalSettingsSchema });
  },

  /* ---------- Admin users ---------- */

  admins(query: PageQuery & { role?: Exclude<StaffRole, "OTHER"> } = {}, signal?: AbortSignal): Promise<AdminsPage> {
    return http.get("/admin/settings/admins", { query: { ...query }, signal, schema: adminsPageSchema });
  },

  /**
   * Owner: anyone but the Owner. Admin: only Moderators and Editors. Never your own role.
   * `MEMBER` removes admin access and leaves the membership alone.
   */
  changeRole(userId: string, role: GrantableRole | "MEMBER"): Promise<void> {
    return http.patch(`/admin/settings/admins/${id(userId)}/role`, { body: { role } });
  },

  invites(signal?: AbortSignal): Promise<AdminInvite[]> {
    return http.get("/admin/settings/invites", { signal, schema: inviteListSchema });
  },

  /** Emails a 7-day link and returns it so it can be copied. */
  async invite(email: string, role: GrantableRole): Promise<AdminInvite> {
    const invite = await http.post("/admin/settings/invites", { body: { email, role }, schema: inviteSchema });
    // The spec says the link is "emailed and returned to copy"; flag it in dev when it isn't.
    if (process.env.NODE_ENV === "development" && !invite.link)
      console.warn("[api] POST /admin/settings/invites returned no invite link. Check the response body in the Network tab.");
    return invite;
  },

  /** A fresh link; the old one stops working. */
  resendInvite(inviteId: string): Promise<AdminInvite> {
    return http.post(`/admin/settings/invites/${id(inviteId)}/resend`, { schema: inviteSchema });
  },

  changeInviteRole(inviteId: string, role: GrantableRole): Promise<void> {
    return http.patch(`/admin/settings/invites/${id(inviteId)}`, { body: { role } });
  },

  cancelInvite(inviteId: string): Promise<void> {
    return http.delete(`/admin/settings/invites/${id(inviteId)}`);
  },

  /* ---------- Safety ---------- */

  safety(signal?: AbortSignal): Promise<SafetySettings> {
    return http.get("/admin/settings/safety", { signal, schema: safetySettingsSchema });
  },

  updateSafety(input: UpdateSafetyInput): Promise<void> {
    return http.patch("/admin/settings/safety", { body: input });
  },

  /** The phrases the crisis detector looks for. */
  crisisKeywords(category?: CrisisCategory, signal?: AbortSignal): Promise<CrisisKeyword[]> {
    return http.get("/admin/settings/safety/crisis-keywords", { query: { category }, signal, schema: crisisKeywordListSchema });
  },

  addCrisisKeyword(input: CrisisKeywordInput): Promise<CrisisKeyword> {
    return http.post("/admin/settings/safety/crisis-keywords", { body: input, schema: crisisKeywordSchema });
  },

  updateCrisisKeyword(keywordId: string, input: { category?: CrisisCategory; strength?: KeywordStrength; isActive?: boolean }): Promise<void> {
    return http.patch(`/admin/settings/safety/crisis-keywords/${id(keywordId)}`, { body: input });
  },

  removeCrisisKeyword(keywordId: string): Promise<void> {
    return http.delete(`/admin/settings/safety/crisis-keywords/${id(keywordId)}`);
  },

  crisisResources(signal?: AbortSignal): Promise<CrisisResource[]> {
    return http.get("/admin/settings/safety/crisis-resources", { signal, schema: crisisResourceListSchema });
  },

  addCrisisResource(input: CrisisResourceInput): Promise<CrisisResource> {
    return http.post("/admin/settings/safety/crisis-resources", { body: input, schema: crisisResourceSchema });
  },

  updateCrisisResource(resourceId: string, input: Partial<CrisisResourceInput>): Promise<void> {
    return http.patch(`/admin/settings/safety/crisis-resources/${id(resourceId)}`, { body: input });
  },

  removeCrisisResource(resourceId: string): Promise<void> {
    return http.delete(`/admin/settings/safety/crisis-resources/${id(resourceId)}`);
  },

  /** Includes switched-off reasons. */
  reportReasons(signal?: AbortSignal): Promise<ReportReason[]> {
    return http.get("/admin/settings/report-reasons", { signal, schema: reportReasonListSchema });
  },

  addReportReason(label: string): Promise<ReportReason> {
    return http.post("/admin/settings/report-reasons", { body: { label }, schema: reportReasonSchema });
  },

  /** Renaming also renames it on reports already raised. */
  updateReportReason(reasonId: string, input: { label?: string; isActive?: boolean }): Promise<void> {
    return http.patch(`/admin/settings/report-reasons/${id(reasonId)}`, { body: input });
  },

  /** Every reason except "Something else", in order. */
  reorderReportReasons(ids: string[]): Promise<void> {
    return http.put("/admin/settings/report-reasons/order", { body: { ids } });
  },

  removeReportReason(reasonId: string): Promise<void> {
    return http.delete(`/admin/settings/report-reasons/${id(reasonId)}`);
  },

  /* ---------- Branding ---------- */

  branding(signal?: AbortSignal): Promise<Branding> {
    return http.get("/admin/settings/branding", { signal, schema: brandingSchema });
  },

  /** Logo and icon are BRANDING_IMAGE upload ids (null removes one). Members get these from `GET /community`. */
  updateBranding(input: UpdateBrandingInput): Promise<Branding> {
    return http.patch("/admin/settings/branding", { body: input, schema: brandingSchema });
  },

  /* ---------- Data ---------- */

  /** Starts a background export; poll `exportById` until it is ready. */
  startExport(input: CreateExportInput): Promise<DataExport> {
    return http.post("/admin/data/exports", { body: input, schema: dataExportSchema });
  },

  /** Before exporting: member count, rows per section and a rough size. */
  exportEstimate(query: { sections: ExportSection[]; from?: string; to?: string }, signal?: AbortSignal): Promise<ExportEstimate> {
    return http.get("/admin/data/exports/estimate", { query, signal, schema: exportEstimateSchema });
  },

  /** Checks rows and says what would happen. Writes nothing. */
  previewImport(input: ImportInput): Promise<ImportSummary> {
    return http.post("/admin/data/imports/preview", { body: input, schema: importPreviewSchema });
  },

  /** Imports in the background: new members get a temporary password by email, existing ones are skipped. */
  startImport(input: ImportInput): Promise<DataImport> {
    return http.post("/admin/data/imports", { body: input, schema: dataImportSchema });
  },

  imports(signal?: AbortSignal): Promise<DataImport[]> {
    return http.get("/admin/data/imports", { signal, schema: dataImportListSchema });
  },

  /** With its per-row report (cleared after 30 days). */
  importById(importId: string, signal?: AbortSignal): Promise<DataImport> {
    return http.get(`/admin/data/imports/${id(importId)}`, { signal, schema: dataImportSchema });
  },

  exports(signal?: AbortSignal): Promise<DataExport[]> {
    return http.get("/admin/data/exports", { signal, schema: dataExportListSchema });
  },

  /** Download links last 24 hours after the export is ready. */
  exportById(exportId: string, signal?: AbortSignal): Promise<DataExport> {
    return http.get(`/admin/data/exports/${id(exportId)}`, { signal, schema: dataExportSchema });
  },

  erasureRequests(query: PageQuery & { status?: ErasureStatus } = {}, signal?: AbortSignal): Promise<ErasurePage> {
    return http.get("/admin/data/erasure-requests", { query: { ...query }, signal, schema: erasurePageSchema });
  },

  /** Label → outcome rows ("Posts", "Deleted"). */
  erasurePreview(requestId: string, signal?: AbortSignal): Promise<Array<[string, string]>> {
    return http.get(`/admin/data/erasure-requests/${id(requestId)}/preview`, { signal, schema: erasurePreviewSchema });
  },

  /** Cannot be undone. */
  completeErasure(requestId: string): Promise<void> {
    return http.post(`/admin/data/erasure-requests/${id(requestId)}/complete`, { body: { confirm: "ERASE" } });
  },

  /** A member's data, the same as their own export. The API audits it. */
  memberExport(userId: string): Promise<unknown> {
    return http.get(`/admin/data/members/${id(userId)}/export`, { schema: z.unknown() });
  },

  /* ---------- Audit log ---------- */

  auditLog(query: AuditQuery = {}, signal?: AbortSignal): Promise<AuditPage> {
    return http.get("/admin/audit-log", { query: { ...query }, signal, schema: auditPageSchema });
  },

  /** CSV, at most 10,000 rows. The export itself is audited. */
  exportAuditLog(query: Omit<AuditQuery, "page" | "pageSize"> = {}): Promise<DownloadedFile> {
    return http.download("/admin/audit-log/export", { query: { ...query } });
  },

  adminAudit(adminId: string, query: AuditQuery = {}, signal?: AbortSignal): Promise<AdminAuditPage> {
    return http.get(`/admin/audit-log/admins/${id(adminId)}`, { query: { ...query }, signal, schema: adminAuditSchema });
  },
};
