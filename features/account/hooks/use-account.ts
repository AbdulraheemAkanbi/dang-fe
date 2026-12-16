import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authKeys, useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { authService, ROLE_LABEL } from "@/services";
import { inboxService } from "@/services/inbox.service";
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
 * The signed-in admin's account. Name, email, role, photo, two-factor, time zone and when the
 * password last changed are live (`GET /admin/auth/me`); devices are still mock (`GET
 * /auth/sessions` has no documented response yet).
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
      timezone: admin.timezone ?? mock.timezone,
      passwordChangedAt: admin.passwordChangedAt ?? mock.passwordChangedAt,
    },
  };
}
/** Badge counts for the topbar avatar and the profile rail. Refreshes every minute. */
export const useAccountSummary = () => useQuery({ queryKey: accountKeys.summary(), queryFn: inboxService.summary, refetchInterval: 60_000 });
export const useInbox = (f: InboxFilter, enabled = true) => useQuery({ queryKey: accountKeys.inbox(f), queryFn: () => inboxService.feed(f), enabled });
export const useUrgent = (enabled = true) => useQuery({ queryKey: accountKeys.urgent(), queryFn: inboxService.urgent, enabled, refetchInterval: 60_000 });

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

export const useSignOutOthers = () => useAccountMutation(() => accountService.signOutOthers());
/** One item by id, or every item in a tab (`{ all: filter }`). */
export const useMarkInboxRead = () =>
  useAccountMutation((v: string | { all: InboxFilter }) => (typeof v === "string" ? inboxService.markRead(v) : inboxService.readAll(v.all)));

/** `/admin/search`; runs from 2 characters. */
export const useAdminSearch = (q: string) =>
  useQuery({ queryKey: [...accountKeys.all, "search", q.trim()], queryFn: () => inboxService.search(q), enabled: q.trim().length >= 2, staleTime: 30_000 });
