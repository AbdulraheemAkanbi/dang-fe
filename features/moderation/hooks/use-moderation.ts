import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { useReportReasons } from "@/features/settings/hooks/use-settings";
import { memberKeys } from "@/features/members/hooks/use-members";
import { seenStaff } from "@/services/contracts/moderation.contract";
import { moderationService } from "@/services/moderation.service";
import type { AnonFilters, AnonRejectReason, CrisisActionInput, CrisisFilters, LogFilters, Moderator, Priority, ReportActionInput, ReportFilters } from "../types";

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
  assignees: () => [...moderationKeys.all, "assignees"] as const,
};

export interface ReasonOption {
  value: string;
  label: string;
}

/**
 * The report reasons from Settings › Safety, as the moderation actions must send them (by id).
 * `match` picks the one whose name fits a label ("Harassment · naming…" or the case's reason).
 */
export function useReasonOptions() {
  const { data, isPending } = useReportReasons();
  const options: ReasonOption[] = (data ?? []).filter((r) => r.isActive).map((r) => ({ value: r.id, label: r.label }));
  const catchAll = (data ?? []).find((r) => r.isCatchAll)?.id;
  const match = (...labels: (string | undefined)[]): string => {
    for (const l of labels) {
      const x = (l ?? "").toLowerCase().split("·")[0]!.trim();
      if (!x) continue;
      const hit = options.find((o) => o.label.toLowerCase() === x) ?? options.find((o) => x.includes(o.label.toLowerCase()) || o.label.toLowerCase().includes(x));
      if (hit) return hit.value;
    }
    return catchAll ?? options[0]?.value ?? "";
  };
  return { options, match, loading: isPending };
}

export interface ModeratorDirectory {
  /** People a case or signal can go to, lightest load first. */
  list: Moderator[];
  /** The signed-in admin's id ("" until `/me` loads). */
  meId: string;
  /** Only the Owner may assign a case to someone else. */
  isOwner: boolean;
  /** Anyone seen in a response (assignees, actors in the log), by id. */
  find: (id: string | null | undefined) => Moderator | undefined;
  /** Open cases per admin, for the Assign dialog. */
  openByAssignee: Record<string, number>;
}

/** Staff names and loads from `GET /admin/moderation/assignees`, plus the signed-in admin. */
export function useModerators(): ModeratorDirectory {
  const me = useCurrentAdmin().data;
  const { data } = useQuery({ queryKey: moderationKeys.assignees(), queryFn: ({ signal }) => moderationService.assignees(signal), staleTime: 60_000 });
  const meId = me?.id ?? "";
  const list = (data ?? []).map((m) => (m.id === meId ? { ...m, short: "You" } : m));
  const self: Moderator | undefined = me ? { id: me.id, name: me.name, short: "You", role: me.role, avatarUrl: me.avatarUrl } : undefined;
  return {
    list,
    meId,
    isOwner: me?.role === "SUPER_ADMIN",
    find: (id) => {
      if (!id) return undefined;
      if (id === meId) return list.find((m) => m.id === id) ?? self;
      return list.find((m) => m.id === id) ?? seenStaff.get(id);
    },
    openByAssignee: Object.fromEntries(list.map((m) => [m.id, m.openCases ?? 0])),
  };
}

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
/** Takes the member id (the API lifts suspensions on the member, not the case). */
export const useLiftSuspension = () => useModerationMutation((memberId: string) => moderationService.liftSuspension(memberId));
export const useBulkReports = () =>
  useModerationMutation((v: { ids: string[]; action: "dismissed" | "removed"; reasonId?: string }) => moderationService.bulk(v.ids, v.action, v.reasonId));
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
