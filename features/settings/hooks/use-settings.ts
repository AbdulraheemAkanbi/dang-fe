import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { moderationKeys } from "@/features/moderation/hooks/use-moderation";
import {
  settingsService,
  type CreateExportInput,
  type CrisisResourceInput,
  type DataExport,
  type ErasureRequest,
  type GrantableRole,
  type ReportReason,
  type UpdateGeneralInput,
  type UpdateSafetyInput,
  type CrisisCategory,
  type CrisisKeywordInput,
  type DataImport,
  type ExportSection,
  type ImportInput,
  type KeywordStrength,
} from "@/services";
import { uploadsService } from "@/services/uploads.service";
import { rangeFrom } from "../roles";
import type { AdminAuditFilters, AdminList, AuditFilters, SettingsRole } from "../types";

export const settingsKeys = {
  all: ["settings"] as const,
  general: () => [...settingsKeys.all, "general"] as const,
  admins: (search: string, role: string) => [...settingsKeys.all, "admins", search, role] as const,
  safety: () => [...settingsKeys.all, "safety"] as const,
  resources: () => [...settingsKeys.all, "crisis-resources"] as const,
  reasons: () => [...settingsKeys.all, "report-reasons"] as const,
  exports: () => [...settingsKeys.all, "exports"] as const,
  estimate: (q: unknown) => [...settingsKeys.all, "exports", "estimate", q] as const,
  imports: () => [...settingsKeys.all, "imports"] as const,
  importItem: (id: string) => [...settingsKeys.all, "imports", id] as const,
  branding: () => [...settingsKeys.all, "branding"] as const,
  keywords: () => [...settingsKeys.all, "crisis-keywords"] as const,
  erasures: () => [...settingsKeys.all, "erasures"] as const,
  erasurePreview: (id: string) => [...settingsKeys.all, "erasures", id, "preview"] as const,
  audit: (f: AuditFilters) => [...settingsKeys.all, "audit", f] as const,
  adminAudit: (id: string, f: AdminAuditFilters) => [...settingsKeys.all, "audit", "admin", id, f] as const,
};

/* ---------- Queries ---------- */

export const useGeneralSettings = () => useQuery({ queryKey: settingsKeys.general(), queryFn: ({ signal }) => settingsService.general(signal) });

/** Active admins (API-filtered) and open invites (filtered here: the invites endpoint takes no filters). */
export const useAdmins = (search: string, role: SettingsRole | "") =>
  useQuery({
    queryKey: settingsKeys.admins(search, role),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<AdminList> => {
      const q = search.trim();
      const [filtered, everyone, invites] = await Promise.all([
        settingsService.admins({ q: q || undefined, role: role || undefined, pageSize: 100 }, signal),
        // Unfiltered, for the role counts when the API doesn't send them.
        q || role ? settingsService.admins({ pageSize: 100 }, signal) : null,
        settingsService.invites(signal),
      ]);
      const all = everyone ?? filtered;
      const needle = q.toLowerCase();
      const invited = invites
        .filter((i) => (!needle || i.email.toLowerCase().includes(needle)) && (!role || i.role === role))
        .sort((a, b) => b.invitedAt.localeCompare(a.invitedAt));
      const roleCounts: AdminList["roleCounts"] = { "": all.total + invites.length };
      for (const r of ["SUPER_ADMIN", "ADMIN", "MODERATOR", "EDITOR"] as const)
        roleCounts[r] = (all.roleCounts[r] ?? all.items.filter((a) => a.role === r).length) + invites.filter((i) => i.role === r).length;
      return { active: filtered.items.filter((a) => a.role !== "OTHER"), invited, roleCounts, now: Date.now() };
    },
  });

export const useSafetySettings = () => useQuery({ queryKey: settingsKeys.safety(), queryFn: ({ signal }) => settingsService.safety(signal) });

/** Support lines a moderator sends from a crisis signal. Moderation reads these too. */
export const useCrisisResources = () => useQuery({ queryKey: settingsKeys.resources(), queryFn: ({ signal }) => settingsService.crisisResources(signal) });

export const useReportReasons = () => useQuery({ queryKey: settingsKeys.reasons(), queryFn: ({ signal }) => settingsService.reportReasons(signal) });

const building = (list: DataExport[] | undefined) => list?.some((x) => !x.ready && !x.failed) ?? false;

/** Recent exports. Polls while one is still being built. */
export const useExports = () =>
  useQuery({
    queryKey: settingsKeys.exports(),
    queryFn: ({ signal }) => settingsService.exports(signal),
    refetchInterval: (q) => (building(q.state.data) ? 5_000 : false),
  });

/** Waiting and completed requests together, waiting first. */
export const useErasureRequests = () =>
  useQuery({
    queryKey: settingsKeys.erasures(),
    queryFn: async ({ signal }) => {
      const [pending, done] = await Promise.all([
        settingsService.erasureRequests({ status: "PENDING", pageSize: 100 }, signal),
        settingsService.erasureRequests({ status: "COMPLETED", pageSize: 20 }, signal),
      ]);
      const rows: ErasureRequest[] = [...pending.items.sort((a, b) => a.dueAt.localeCompare(b.dueAt)), ...done.items];
      return { rows, overdue: pending.overdue };
    },
  });

export const useErasurePreview = (id: string | null) =>
  useQuery({
    queryKey: settingsKeys.erasurePreview(id ?? ""),
    queryFn: ({ signal }) => settingsService.erasurePreview(id!, signal),
    enabled: Boolean(id),
    staleTime: 60_000,
  });

export const useAudit = (f: AuditFilters) =>
  useQuery({
    queryKey: settingsKeys.audit(f),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => ({
      ...(await settingsService.auditLog(
        { q: f.search.trim() || undefined, area: f.area === "all" ? undefined : f.area, adminId: f.whoId || undefined, from: rangeFrom(f.range, Date.now()), page: f.page, pageSize: f.pageSize },
        signal
      )),
      now: Date.now(),
    }),
  });

export const useAdminAudit = (id: string, f: AdminAuditFilters) =>
  useQuery({
    queryKey: settingsKeys.adminAudit(id, f),
    placeholderData: keepPreviousData,
    retry: false,
    queryFn: async ({ signal }) => ({
      ...(await settingsService.adminAudit(
        id,
        { q: f.search.trim() || undefined, area: f.area === "all" ? undefined : f.area, from: rangeFrom(f.range, Date.now()), page: f.page, pageSize: f.pageSize },
        signal
      )),
      now: Date.now(),
    }),
  });

/* ---------- Mutations ---------- */

function useSettingsMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: settingsKeys.all });
      // Report reasons and support lines are read by moderation too.
      void qc.invalidateQueries({ queryKey: moderationKeys.all });
    },
  });
}

export function useUpdateGeneral() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateGeneralInput) => settingsService.updateGeneral(input),
    onSuccess: (next) => {
      qc.setQueryData(settingsKeys.general(), next);
      void qc.invalidateQueries({ queryKey: [...settingsKeys.all, "audit"] });
    },
  });
}

export const useInviteAdmin = () => useSettingsMutation((v: { email: string; role: GrantableRole }) => settingsService.invite(v.email, v.role));
export const useChangeRole = () =>
  useSettingsMutation((v: { kind: "admin" | "invite"; id: string; role: GrantableRole }) =>
    v.kind === "admin" ? settingsService.changeRole(v.id, v.role) : settingsService.changeInviteRole(v.id, v.role)
  );
/** Removing admin access is a role change to MEMBER; the membership stays. */
export const useRemoveAdmin = () => useSettingsMutation((userId: string) => settingsService.changeRole(userId, "MEMBER"));
export const useResendInvite = () => useSettingsMutation((id: string) => settingsService.resendInvite(id));
export const useCancelInvite = () => useSettingsMutation((id: string) => settingsService.cancelInvite(id));

export const useUpdateSafety = () => useSettingsMutation((input: UpdateSafetyInput) => settingsService.updateSafety(input));
export const useSaveCrisisResource = () =>
  useSettingsMutation((v: { id?: string; input: CrisisResourceInput }) =>
    v.id ? settingsService.updateCrisisResource(v.id, v.input) : settingsService.addCrisisResource(v.input).then(() => undefined)
  );
export const useRemoveCrisisResource = () => useSettingsMutation((id: string) => settingsService.removeCrisisResource(id));

export const useAddReportReason = () => useSettingsMutation((label: string) => settingsService.addReportReason(label));
export const useUpdateReportReason = () =>
  useSettingsMutation((v: { id: string; label?: string; isActive?: boolean }) => settingsService.updateReportReason(v.id, { label: v.label, isActive: v.isActive }));
export const useRemoveReportReason = () => useSettingsMutation((id: string) => settingsService.removeReportReason(id));

/** Shows the new order straight away; rolls back if the save fails. */
export function useReorderReportReasons() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ordered: ReportReason[]) => settingsService.reorderReportReasons(ordered.filter((r) => !r.isCatchAll).map((r) => r.id)),
    onMutate: async (ordered) => {
      await qc.cancelQueries({ queryKey: settingsKeys.reasons() });
      const before = qc.getQueryData<ReportReason[]>(settingsKeys.reasons());
      qc.setQueryData(settingsKeys.reasons(), ordered);
      return { before };
    },
    onError: (_e, _v, ctx) => ctx?.before && qc.setQueryData(settingsKeys.reasons(), ctx.before),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: settingsKeys.all });
      void qc.invalidateQueries({ queryKey: moderationKeys.all });
    },
  });
}

export const useStartExport = () => useSettingsMutation((input: CreateExportInput) => settingsService.startExport(input));
export const useCompleteErasure = () => useSettingsMutation((id: string) => settingsService.completeErasure(id));
export const useMemberExport = () => useSettingsMutation((userId: string) => settingsService.memberExport(userId));

/* ---------- Added: export estimate, member import, branding, crisis keywords ---------- */

/** Rough rows and size before exporting. `enabled` lets the screen fetch only once the dialog is open. */
export const useExportEstimate = (q: { sections: ExportSection[]; from?: string; to?: string }, enabled: boolean) =>
  useQuery({
    queryKey: settingsKeys.estimate(q),
    queryFn: ({ signal }) => settingsService.exportEstimate(q, signal),
    enabled: enabled && q.sections.length > 0,
    staleTime: 60_000,
  });

const importing = (list: DataImport[] | undefined) => Boolean(list?.some((x) => x.status === "queued" || x.status === "running"));

/** Recent imports; polls every 5s while one is still running. */
export const useImports = () =>
  useQuery({
    queryKey: settingsKeys.imports(),
    queryFn: ({ signal }) => settingsService.imports(signal),
    refetchInterval: (q) => (importing(q.state.data) ? 5_000 : false),
  });

export const useImportReport = (id: string | null) =>
  useQuery({ queryKey: settingsKeys.importItem(id ?? ""), queryFn: ({ signal }) => settingsService.importById(id ?? "", signal), enabled: id !== null });

/** Preview writes nothing, so it doesn't invalidate anything. */
export const usePreviewImport = () => useMutation({ mutationFn: (input: ImportInput) => settingsService.previewImport(input) });
export const useStartImport = () => useSettingsMutation((input: ImportInput) => settingsService.startImport(input));

export const useBranding = () => useQuery({ queryKey: settingsKeys.branding(), queryFn: ({ signal }) => settingsService.branding(signal) });

/** Uploads any new image first (BRANDING_IMAGE), then saves. `null` removes a logo or icon. */
export const useUpdateBranding = () =>
  useSettingsMutation(async (v: { primaryColor?: string; logo?: Blob | null; icon?: Blob | null }) => {
    const upload = async (b: Blob | null | undefined) => (b === undefined ? undefined : b === null ? null : uploadsService.upload(b, "BRANDING_IMAGE"));
    return settingsService.updateBranding({ primaryColor: v.primaryColor, logoUploadId: await upload(v.logo), iconUploadId: await upload(v.icon) });
  });

export const useCrisisKeywords = () => useQuery({ queryKey: settingsKeys.keywords(), queryFn: ({ signal }) => settingsService.crisisKeywords(undefined, signal) });
export const useAddCrisisKeyword = () => useSettingsMutation((input: CrisisKeywordInput) => settingsService.addCrisisKeyword(input));
export const useUpdateCrisisKeyword = () =>
  useSettingsMutation((v: { id: string; category?: CrisisCategory; strength?: KeywordStrength; isActive?: boolean }) => {
    const { id, ...input } = v;
    return settingsService.updateCrisisKeyword(id, input);
  });
export const useRemoveCrisisKeyword = () => useSettingsMutation((id: string) => settingsService.removeCrisisKeyword(id));
