import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { memberKeys } from "@/features/members/hooks/use-members";
import { moderationService } from "../api/moderation.service";
import type { AnonFilters, AnonRejectReason, CrisisActionInput, CrisisFilters, LogFilters, Priority, ReportActionInput, ReportFilters } from "../types";

export const moderationKeys = {
  all: ["moderation"] as const,
  stats: () => [...moderationKeys.all, "stats"] as const,
  reports: (f: ReportFilters) => [...moderationKeys.all, "reports", f] as const,
  report: (id: string) => [...moderationKeys.all, "report", id] as const,
  signals: (f: CrisisFilters) => [...moderationKeys.all, "signals", f] as const,
  signal: (id: string) => [...moderationKeys.all, "signal", id] as const,
  log: (f: LogFilters) => [...moderationKeys.all, "log", f] as const,
  entry: (id: string) => [...moderationKeys.all, "entry", id] as const,
  anonStats: () => [...moderationKeys.all, "anon-stats"] as const,
  anonList: (f: AnonFilters) => [...moderationKeys.all, "anon", f] as const,
  anon: (id: string) => [...moderationKeys.all, "anon-post", id] as const,
};

export const useModerationStats = () => useQuery({ queryKey: moderationKeys.stats(), queryFn: () => moderationService.getStats() });

export const useReports = (f: ReportFilters) =>
  useQuery({ queryKey: moderationKeys.reports(f), queryFn: () => moderationService.listReports(f), placeholderData: keepPreviousData });

export const useReport = (id: string) => useQuery({ queryKey: moderationKeys.report(id), queryFn: () => moderationService.getReport(id) });

export const useSignals = (f: CrisisFilters) =>
  useQuery({ queryKey: moderationKeys.signals(f), queryFn: () => moderationService.listSignals(f), placeholderData: keepPreviousData });

export const useSignal = (id: string) => useQuery({ queryKey: moderationKeys.signal(id), queryFn: () => moderationService.getSignal(id) });

export const useLog = (f: LogFilters) =>
  useQuery({ queryKey: moderationKeys.log(f), queryFn: () => moderationService.listLog(f), placeholderData: keepPreviousData });

export const useLogEntry = (id: string | null) =>
  useQuery({ queryKey: moderationKeys.entry(id ?? ""), queryFn: () => moderationService.getLogEntry(id ?? ""), enabled: id !== null });

function useModerationMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: moderationKeys.all });
      // Suspensions and bans change the member's status.
      void qc.invalidateQueries({ queryKey: memberKeys.all });
    },
  });
}

export const useUpdateReport = () =>
  useModerationMutation((v: { id: string; priority?: Priority; assigneeId?: string | null }) =>
    moderationService.updateReport(v.id, { priority: v.priority, assigneeId: v.assigneeId })
  );
export const useAssignReports = () =>
  useModerationMutation((v: { ids: string[]; assigneeId: string }) => moderationService.assignTo(v.ids, v.assigneeId));
export const useAssignToMe = () => useModerationMutation((ids: string[]) => moderationService.assignToMe(ids));
export const useActOnReport = () =>
  useModerationMutation((v: { id: string; input: ReportActionInput }) => moderationService.actOnReport(v.id, v.input));
export const useLiftSuspension = () => useModerationMutation((id: string) => moderationService.liftSuspension(id));
export const useBulkReports = () =>
  useModerationMutation((v: { ids: string[]; action: "dismissed" | "removed" }) => moderationService.bulk(v.ids, v.action));
export const useAssignSignal = () =>
  useModerationMutation((v: { id: string; assigneeId: string | null }) => moderationService.assignSignal(v.id, v.assigneeId));
export const useActOnSignal = () =>
  useModerationMutation((v: { id: string; input: CrisisActionInput }) => moderationService.actOnSignal(v.id, v.input));

export const useAnonStats = () => useQuery({ queryKey: moderationKeys.anonStats(), queryFn: () => moderationService.anonStats() });
export const useAnonList = (f: AnonFilters) =>
  useQuery({ queryKey: moderationKeys.anonList(f), queryFn: () => moderationService.listAnon(f), placeholderData: keepPreviousData });
export const useAnonPost = (id: string) => useQuery({ queryKey: moderationKeys.anon(id), queryFn: () => moderationService.getAnon(id), retry: false });

export const useApproveAnon = () => useModerationMutation((ids: string[]) => moderationService.approveAnon(ids));
export const useRejectAnon = () =>
  useModerationMutation((v: { ids: string[]; reason: AnonRejectReason; note: string }) => moderationService.rejectAnon(v.ids, v.reason, v.note));
export const useSendAnonResources = () => useModerationMutation((id: string) => moderationService.sendAnonResources(id));
export const useUnmaskAnon = () => useModerationMutation((v: { id: string; why: string; message: string; mfaToken: string }) =>
    moderationService.unmaskAnon(v.id, v.why, v.message, v.mfaToken)
  );
