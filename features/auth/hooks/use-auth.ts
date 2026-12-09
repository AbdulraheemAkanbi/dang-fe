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
  type ResetCodeInput,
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
  mustChangePassword: user.mustChangePassword ?? false,
  timezone: user.profile?.timezone ?? undefined,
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
      adminAuthService.verifyCode({ challengeToken: v.challengeToken, code: v.code, rememberMe: v.remember }),
    onSuccess: (res, v) => {
      // Nothing cached from a previous admin should survive into this session.
      queryClient.clear();
      // The API decides how long the session lives; keep the tokens to match.
      const persistent = res.persistent ?? v.remember;
      tokenStore.set({ accessToken: res.accessToken, refreshToken: res.refreshToken }, persistent ? "local" : "session");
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

/** Checks the emailed reset code before showing the new-password screen. */
export function useCheckResetCode() {
  return useMutation({ mutationFn: (input: ResetCodeInput) => authService.checkResetCode(input) });
}

/**
 * `PATCH /auth/password`. The API signs the account out everywhere afterwards, this device
 * included, so the local session is cleared too and the caller sends her back to sign-in.
 * Used for the temporary password after an invite and for changing it from the profile.
 */
export function useChangePasswordAndSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) => authService.changePassword(v),
    onSuccess: () => {
      tokenStore.clear();
      queryClient.clear();
    },
  });
}

export function useResetPassword() {
  return useMutation({ mutationFn: (input: ResetPasswordInput) => authService.resetPassword(input) });
}

/* ---------- Two-factor (authenticator app) ---------- */

/** Keeps the cached signed-in admin's two-factor flag in step with the API. */
function useSetTwoFactor() {
  const queryClient = useQueryClient();
  return (enabled: boolean) => {
    queryClient.setQueryData<CurrentAdmin>(authKeys.me(), (me) => (me ? { ...me, twoFactorEnabled: enabled } : me));
    void queryClient.invalidateQueries({ queryKey: authKeys.me() });
  };
}

/** Step 1 of turning two-factor on: checks the password, returns the secret and the QR code's URI. */
export function useSetupMfa() {
  return useMutation({ mutationFn: (currentPassword: string) => authService.setupMfa(currentPassword) });
}

/** Step 2: the first code from the app turns two-factor on. */
export function useEnableMfa() {
  const setTwoFactor = useSetTwoFactor();
  return useMutation({ mutationFn: (totp: string) => authService.enableMfa(totp), onSuccess: setTwoFactor });
}

/** Turning it off needs a current code, so a stolen session alone can't remove it. */
export function useDisableMfa() {
  const setTwoFactor = useSetTwoFactor();
  return useMutation({ mutationFn: (totp: string) => authService.disableMfa(totp), onSuccess: setTwoFactor });
}

/**
 * Step-up check before a sensitive action (e.g. unmasking): trades a current code for a
 * short-lived `mfaToken`. Get a fresh one per action; never store it.
 */
export function useVerifyMfa() {
  return useMutation({ mutationFn: (totp: string) => authService.verifyMfa(totp) });
}
