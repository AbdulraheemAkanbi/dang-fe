import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Carries the sign-in challenge between the password and code screens, and the email and
 * checked code through "Forgot password" → code → new password. The challenge and email are
 * kept in sessionStorage so a reload (or a dev Fast Refresh) doesn't lose them; the reset code
 * stays in memory only. Nothing goes in the URL, and it is cleared once done.
 */
interface SignInChallenge {
  challengeToken: string;
  email: string;
  /** Keep the session after the browser closes. */
  remember: boolean;
  /** Where to go after signing in. */
  next: string;
  /** When step 1 succeeded; the API's challenge lasts 10 minutes. */
  startedAt: number;
}

interface AuthFlowState {
  challenge: SignInChallenge | null;
  resetEmail: string | null;
  /** The emailed reset code once `/reset/check` accepted it. Memory only. */
  resetCode: string | null;
  startChallenge: (challenge: SignInChallenge) => void;
  /** A resent code can come with a new challenge token. */
  replaceChallengeToken: (challengeToken: string) => void;
  setResetEmail: (email: string) => void;
  setResetCode: (code: string) => void;
  clear: () => void;
}

export const CHALLENGE_TTL_MS = 10 * 60_000;

export const useAuthFlowStore = create<AuthFlowState>()(
  persist(
    (set) => ({
      challenge: null,
      resetEmail: null,
      resetCode: null,
      startChallenge: (challenge) => set({ challenge }),
      replaceChallengeToken: (challengeToken) => set((s) => (s.challenge ? { challenge: { ...s.challenge, challengeToken } } : s)),
      setResetEmail: (resetEmail) => set({ resetEmail, resetCode: null }),
      setResetCode: (resetCode) => set({ resetCode }),
      clear: () => set({ challenge: null, resetEmail: null, resetCode: null }),
    }),
    {
      name: "dang.auth-flow",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ challenge: s.challenge, resetEmail: s.resetEmail }),
      // Read storage after mount, so the server and first client render match.
      skipHydration: true,
    }
  )
);

/** True once the flow state has been read back from sessionStorage (after mount). */
export function useAuthFlowHydrated(): boolean {
  useEffect(() => {
    if (!useAuthFlowStore.persist.hasHydrated()) void useAuthFlowStore.persist.rehydrate();
  }, []);
  return useSyncExternalStore(
    (onChange) => useAuthFlowStore.persist.onFinishHydration(onChange),
    () => useAuthFlowStore.persist.hasHydrated(),
    () => false
  );
}

/** Only same-site paths, so `?next=` can't send anyone to another website. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") && !next.startsWith("/sign-in") ? next : "/dashboard";
}
