import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authKeys, useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { authService, ROLE_LABEL } from "@/services";
import { accountService } from "../api/account.service";
import type { Account, AccountPatch, InboxFilter } from "../types";

export const accountKeys = {
  all: ["account"] as const,
  me: () => [...accountKeys.all, "me"] as const,
  summary: () => [...accountKeys.all, "summary"] as const,
  inbox: (f: InboxFilter) => [...accountKeys.all, "inbox", f] as const,
  urgent: () => [...accountKeys.all, "urgent"] as const,
};

/**
 * The signed-in admin's account. Name, email, role, photo and two-factor are live
 * (`GET /admin/auth/me`); time zone, password age and devices are still mock because the API
 * doesn't return them yet.
 */
export function useAccount(): { data: Account | undefined } {
  const mock = useQuery({ queryKey: accountKeys.me(), queryFn: () => accountService.get() }).data;
  const admin = useCurrentAdmin().data;
  if (!mock || !admin) return { data: undefined };
  return {
    data: {
      ...mock,
      name: admin.name,
      email: admin.email,
      avatarUrl: admin.avatarUrl,
      role: ROLE_LABEL[admin.role],
      twoFactor: admin.twoFactorEnabled,
    },
  };
}
export const useAccountSummary = () => useQuery({ queryKey: accountKeys.summary(), queryFn: () => accountService.summary() });
export const useInbox = (f: InboxFilter, enabled = true) => useQuery({ queryKey: accountKeys.inbox(f), queryFn: () => accountService.inbox(f), enabled });
export const useUrgent = (enabled = true) => useQuery({ queryKey: accountKeys.urgent(), queryFn: () => accountService.urgent(), enabled });

function useAccountMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => void qc.invalidateQueries({ queryKey: accountKeys.all }) });
}

/** Name and time zone save to the profile; the mock keeps the time zone until `me` returns it. */
export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Pick<AccountPatch, "name" | "timezone">) => {
      await authService.updateMyProfile({ displayName: patch.name?.trim(), timezone: patch.timezone });
      if (patch.timezone) await accountService.update({ timezone: patch.timezone });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: authKeys.me() });
      void qc.invalidateQueries({ queryKey: accountKeys.all });
    },
  });
}

/** Sends a confirmation link to the new address; the email changes once she opens it. */
export const useRequestEmailChange = () =>
  useMutation({ mutationFn: (v: { email: string; password: string }) => authService.requestEmailChange(v.email.trim(), v.password) });

export const useChangePassword = () =>
  useMutation({ mutationFn: (v: { current: string; next: string }) => authService.changePassword({ currentPassword: v.current, newPassword: v.next }) });
export const useSignOutOthers = () => useAccountMutation(() => accountService.signOutOthers());
export const useMarkInboxRead = () => useAccountMutation((ids: string[] | "all") => accountService.markRead(ids));
