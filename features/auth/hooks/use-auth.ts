import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import {
  adminAuthService,
  authService,
  isApiError,
  tokenStore,
  type AdminLoginInput,
  type ApiUser,
  type CurrentAdmin,
  type ResetPasswordInput,
} from "@/services";

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};

/** Whether this browser holds a session. Updates when signing in or out, in any tab. */
export function useSession(): boolean {
  return useSyncExternalStore(tokenStore.subscribe, tokenStore.hasSession, () => false);
}

/** The signed-in admin. Only runs with a session; a dead session clears itself in the client. */
export function useCurrentAdmin() {
  const signedIn = useSession();
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => adminAuthService.me(signal),
    enabled: signedIn,
    staleTime: 5 * 60_000,
    // A 4xx won't fix itself on retry.
    retry: (count, error) => !(isApiError(error) && error.status < 500) && count < 2,
  });
}

const toCurrentAdmin = (user: ApiUser): CurrentAdmin => ({
  id: user.id,
  email: user.email,
  role: user.role,
  name: user.profile?.displayName ?? user.email.split("@")[0] ?? user.email,
  avatarUrl: user.profile?.avatarUrl ?? undefined,
  twoFactorEnabled: user.twoFactorEnabled,
});

/** Step 1: email + password (+ authenticator code when two-factor is on). */
export function useAdminLogin() {
  return useMutation({ mutationFn: (input: AdminLoginInput) => adminAuthService.login(input) });
}

export function useResendLoginCode() {
  return useMutation({ mutationFn: (challengeToken: string) => adminAuthService.resendCode(challengeToken) });
}

/** Step 2: the emailed code. Starts the session and primes the signed-in admin. */
export function useVerifyLoginCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { challengeToken: string; code: string; remember: boolean }) =>
      adminAuthService.verifyCode({ challengeToken: v.challengeToken, code: v.code }),
    onSuccess: (res, v) => {
      // Nothing cached from a previous admin should survive into this session.
      queryClient.clear();
      tokenStore.set({ accessToken: res.accessToken, refreshToken: res.refreshToken }, v.remember ? "local" : "session");
      queryClient.setQueryData(authKeys.me(), toCurrentAdmin(res.user));
      void queryClient.invalidateQueries({ queryKey: authKeys.me() });
    },
  });
}

/** Signs out on the server, then always locally (even if the server call fails). */
export function useAdminLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (allSessions: boolean) => {
      try {
        await adminAuthService.logout({ allSessions });
      } catch {
        // The local session ends regardless; an expired token can't stop a sign-out.
      }
    },
    onSettled: () => {
      tokenStore.clear();
      queryClient.clear();
    },
  });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: (email: string) => authService.requestPasswordReset(email) });
}

export function useResetPassword() {
  return useMutation({ mutationFn: (input: ResetPasswordInput) => authService.resetPassword(input) });
}
