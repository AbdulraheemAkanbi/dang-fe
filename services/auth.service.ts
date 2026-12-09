import {
  acceptedSchema,
  mfaSetupSchema,
  mfaStatusSchema,
  mfaTokenSchema,
  resetDoneSchema,
  type ChangePasswordInput,
  type MfaSetup,
  type ResetCodeInput,
  type ResetPasswordInput,
  resetCodeCheckSchema,
} from "./contracts/auth.contract";
import { http } from "./core/http-client";

/** `/auth`: account endpoints shared with members that admins also use (password, two-factor). */
export const authService = {
  /** Emails a 6-digit reset code. Always "accepted", so it never reveals whether an email exists. */
  async requestPasswordReset(email: string): Promise<void> {
    await http.post("/auth/password/reset-request", { body: { email }, auth: false, schema: acceptedSchema });
  },

  /**
   * Checks the emailed code before the new-password screen (doesn't use it up; wrong tries count
   * towards the limit). Throws 401 for a wrong or expired code, 429 after too many.
   */
  async checkResetCode({ email, code }: ResetCodeInput): Promise<void> {
    await http.post("/auth/password/reset/check", { body: { email, code }, auth: false, schema: resetCodeCheckSchema });
  },

  /** Sets the new password with the same email and code. */
  async resetPassword({ email, code, newPassword }: ResetPasswordInput): Promise<void> {
    await http.post("/auth/password/reset", { body: { email, code, newPassword }, auth: false, schema: resetDoneSchema });
  },

  changePassword(input: ChangePasswordInput): Promise<void> {
    return http.patch("/auth/password", { body: input });
  },

  /**
   * Admins get a confirmation link at the new address; the email only changes once it is opened
   * (`POST /auth/email/confirm-change`). Needs the current password.
   */
  async requestEmailChange(newEmail: string, currentPassword: string): Promise<void> {
    await http.post("/auth/email/change", { body: { newEmail, currentPassword } });
  },

  /** `PATCH /users/me/profile`: the fields an admin edits about themself. */
  async updateMyProfile(patch: { displayName?: string; timezone?: string }): Promise<void> {
    await http.patch("/users/me/profile", { body: patch });
  },

  /** Starts two-factor setup: a secret and an otpauth URI for the QR code. */
  setupMfa(currentPassword: string): Promise<MfaSetup> {
    return http.post("/auth/mfa/setup", { body: { currentPassword }, schema: mfaSetupSchema });
  },

  /** Confirms the first authenticator code and turns two-factor on. */
  async enableMfa(totp: string): Promise<boolean> {
    return (await http.post("/auth/mfa/enable", { body: { totp }, schema: mfaStatusSchema })).enabled;
  },

  async disableMfa(totp: string): Promise<boolean> {
    return (await http.post("/auth/mfa/disable", { body: { totp }, schema: mfaStatusSchema })).enabled;
  },

  /** Short-lived token for sensitive actions such as unmasking an anonymous author. */
  async verifyMfa(totp: string): Promise<string> {
    return (await http.post("/auth/mfa/verify", { body: { totp }, schema: mfaTokenSchema })).mfaToken;
  },
};
