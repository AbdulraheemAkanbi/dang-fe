import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountService } from "../api/account.service";
import type { AccountPatch, InboxFilter } from "../types";

export const accountKeys = {
  all: ["account"] as const,
  me: () => [...accountKeys.all, "me"] as const,
  summary: () => [...accountKeys.all, "summary"] as const,
  inbox: (f: InboxFilter) => [...accountKeys.all, "inbox", f] as const,
  urgent: () => [...accountKeys.all, "urgent"] as const,
};

export const useAccount = () => useQuery({ queryKey: accountKeys.me(), queryFn: () => accountService.get() });
export const useAccountSummary = () => useQuery({ queryKey: accountKeys.summary(), queryFn: () => accountService.summary() });
export const useInbox = (f: InboxFilter, enabled = true) => useQuery({ queryKey: accountKeys.inbox(f), queryFn: () => accountService.inbox(f), enabled });
export const useUrgent = (enabled = true) => useQuery({ queryKey: accountKeys.urgent(), queryFn: () => accountService.urgent(), enabled });

function useAccountMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => void qc.invalidateQueries({ queryKey: accountKeys.all }) });
}

export const useUpdateAccount = () => useAccountMutation((patch: AccountPatch) => accountService.update(patch));
export const useChangePassword = () => useAccountMutation((v: { current: string; next: string }) => accountService.changePassword(v.current, v.next));
export const useSignOutOthers = () => useAccountMutation(() => accountService.signOutOthers());
export const useMarkInboxRead = () => useAccountMutation((ids: string[] | "all") => accountService.markRead(ids));
