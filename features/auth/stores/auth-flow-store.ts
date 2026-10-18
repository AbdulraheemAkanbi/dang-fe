import { create } from "zustand";

/**
 * Carries state between the multi-step auth screens without putting the email in the URL.
 * In-memory only: a hard refresh mid-flow sends the user back to the first step.
 */
interface AuthFlowState {
  resetEmail: string | null;
  resetToken: string | null;
  twoStepEmail: string | null;
  setResetEmail: (email: string) => void;
  setResetToken: (token: string) => void;
  setTwoStepEmail: (maskedEmail: string) => void;
  clear: () => void;
}

export const useAuthFlowStore = create<AuthFlowState>((set) => ({
  resetEmail: null,
  resetToken: null,
  twoStepEmail: null,
  setResetEmail: (resetEmail) => set({ resetEmail, resetToken: null }),
  setResetToken: (resetToken) => set({ resetToken }),
  setTwoStepEmail: (twoStepEmail) => set({ twoStepEmail }),
  clear: () => set({ resetEmail: null, resetToken: null, twoStepEmail: null }),
}));
