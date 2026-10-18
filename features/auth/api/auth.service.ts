import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";

export interface LoginResult {
  /** When true the admin must enter a code before reaching the dashboard. */
  requiresTwoStep: boolean;
  /** Email with the local part masked, e.g. "******doe@example.com". */
  maskedEmail: string;
}

export interface VerifyResetResult {
  /** Short-lived token that authorises the password change. */
  resetToken: string;
}

const delay = (ms = 600): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** "jane.doe@example.com" -> "******doe@example.com" */
export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const visible = local.slice(-3);
  return `${"*".repeat(Math.max(3, local.length - visible.length))}${visible}@${domain}`;
}

/** Mock rule so the error states can be exercised: "0000" is always rejected. */
function assertMockCode(code: string): void {
  if (code === "0000") throw new ApiError(400, "That code is invalid or has expired.");
}

export const authService = {
  async login(input: { email: string; password: string; remember: boolean }): Promise<LoginResult> {
    if (!isMockMode) return apiRequest<LoginResult>("/auth/login", { method: "POST", body: input });
    await delay();
    if (input.password.length < 6) throw new ApiError(401, "Incorrect email or password.");
    return { requiresTwoStep: true, maskedEmail: maskEmail(input.email) };
  },

  async verifyTwoStep(code: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/auth/two-step/verify", { method: "POST", body: { code } });
    await delay();
    assertMockCode(code);
  },

  async requestPasswordReset(email: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/auth/password/forgot", { method: "POST", body: { email } });
    await delay();
  },

  async verifyResetCode(email: string, code: string): Promise<VerifyResetResult> {
    if (!isMockMode)
      return apiRequest<VerifyResetResult>("/auth/password/verify", { method: "POST", body: { email, code } });
    await delay();
    assertMockCode(code);
    return { resetToken: "mock-reset-token" };
  },

  async resetPassword(resetToken: string, password: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>("/auth/password/reset", { method: "POST", body: { resetToken, password } });
    await delay();
  },

  async resendCode(purpose: "reset" | "two-step", email?: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/auth/code/resend", { method: "POST", body: { purpose, email } });
    await delay(400);
  },
};
