import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { moderationKeys } from "@/features/moderation/hooks/use-moderation";
import { settingsService } from "../api/settings.service";
import type { AdminAuditFilters, AdminRole, AuditFilters, CrisisResource, ExportPart, ExportRange, GeneralSettings, Invite, ReportReasonSetting, SafetySettings } from "../types";

export const settingsKeys = {
  all: ["settings"] as const,
  general: () => [...settingsKeys.all, "general"] as const,
  admins: (search: string, role: string) => [...settingsKeys.all, "admins", search, role] as const,
  safety: () => [...settingsKeys.all, "safety"] as const,
  data: () => [...settingsKeys.all, "data"] as const,
  audit: (f: AuditFilters) => [...settingsKeys.all, "audit", f] as const,
  adminAudit: (id: string, f: AdminAuditFilters) => [...settingsKeys.all, "audit", "admin", id, f] as const,
};

export const useGeneralSettings = () => useQuery({ queryKey: settingsKeys.general(), queryFn: () => settingsService.getGeneral() });
export const useAdmins = (search: string, role: AdminRole | "") =>
  useQuery({ queryKey: settingsKeys.admins(search, role), queryFn: () => settingsService.listAdmins(search, role), placeholderData: keepPreviousData });
export const useSafetySettings = () => useQuery({ queryKey: settingsKeys.safety(), queryFn: () => settingsService.getSafety() });
export const useDataOverview = () => useQuery({ queryKey: settingsKeys.data(), queryFn: () => settingsService.getData() });
export const useAudit = (f: AuditFilters) =>
  useQuery({ queryKey: settingsKeys.audit(f), queryFn: () => settingsService.listAudit(f), placeholderData: keepPreviousData });

export const useAdminAudit = (id: string, f: AdminAuditFilters) =>
  useQuery({ queryKey: settingsKeys.adminAudit(id, f), queryFn: () => settingsService.adminAudit(id, f), placeholderData: keepPreviousData, retry: false });

function useSettingsMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: settingsKeys.all });
      // Report reasons and support lines are read by moderation too.
      void qc.invalidateQueries({ queryKey: moderationKeys.all });
    },
  });
}

export const useUpdateGeneral = () => useSettingsMutation((patch: Partial<GeneralSettings>) => settingsService.updateGeneral(patch));
export const useInviteAdmin = () => useSettingsMutation((v: { name: string; email: string; role: Invite["role"] }) => settingsService.invite(v.name, v.email, v.role));
export const useChangeRole = () =>
  useSettingsMutation((v: { kind: "admin" | "invite"; id: string; role: Exclude<AdminRole, "owner"> }) => settingsService.changeRole(v.kind, v.id, v.role));
export const useRemoveAdmin = () => useSettingsMutation((id: string) => settingsService.removeAdmin(id));
export const useResendInvite = () => useSettingsMutation((id: string) => settingsService.resendInvite(id));
export const useCancelInvite = () => useSettingsMutation((id: string) => settingsService.cancelInvite(id));
export const useSaveResource = () =>
  useSettingsMutation((v: { id: CrisisResource["id"]; name: string; contact: string; hours: string }) => settingsService.saveResource(v.id, v));
export const useUpdateSafety = () =>
  useSettingsMutation((patch: Partial<Pick<SafetySettings, "sensitivity" | "alertAdminId" | "alsoAlertOwner">>) => settingsService.updateSafety(patch));
export const useSaveReasons = () => useSettingsMutation((reasons: ReportReasonSetting[]) => settingsService.saveReasons(reasons));
export const useExportEverything = () =>
  useSettingsMutation((v: { parts: ExportPart[]; format: "csv" | "json"; range: ExportRange; rangeLabel: string }) => settingsService.exportEverything(v));
export const useCompleteErasure = () => useSettingsMutation((id: string) => settingsService.completeErasure(id));
