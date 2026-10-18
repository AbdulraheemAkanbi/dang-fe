import { useMutation } from "@tanstack/react-query";
import { authService } from "../api/auth.service";

export function useLogin() {
  return useMutation({ mutationFn: authService.login });
}

export function useVerifyTwoStep() {
  return useMutation({ mutationFn: (code: string) => authService.verifyTwoStep(code) });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: (email: string) => authService.requestPasswordReset(email) });
}

export function useVerifyResetCode() {
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      authService.verifyResetCode(email, code),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ resetToken, password }: { resetToken: string; password: string }) =>
      authService.resetPassword(resetToken, password),
  });
}

export function useResendCode() {
  return useMutation({
    mutationFn: ({ purpose, email }: { purpose: "reset" | "two-step"; email?: string }) =>
      authService.resendCode(purpose, email),
  });
}
