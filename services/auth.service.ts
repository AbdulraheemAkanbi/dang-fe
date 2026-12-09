import {
  acceptedSchema,
  mfaSetupSchema,
  mfaStatusSchema,
  mfaTokenSchema,
  memberTokensSchema,
  type MemberRegister,
  type MemberSignIn,
  type MemberTokens,
  resetDoneSchema,
  type ChangePasswordInput,
  type MfaSetup,
  type ResetPasswordInput,
} from "./contracts/auth.contract";
import { http } from "./core/http-client";

/** `/auth`: account endpoints shared with members that admins also use (password, two-factor). */
export const authService = {
  /** Emails an admin a reset link. Always "accepted", so it never reveals whether an email exists. */
  async requestPasswordReset(email: string): Promise<void> {
    await http.post("/auth/password/reset-request", { body: { email }, auth: false, schema: acceptedSchema });
  },

  /** Sets a new password from the emailed link's token. */
  async resetPassword({ token, newPassword }: ResetPasswordInput): Promise<void> {
    await http.post("/auth/password/reset", { body: { token, newPassword }, auth: false, schema: resetDoneSchema });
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

  /** `POST /auth/login`: a member session, used only to accept an admin invite. */
  memberSignIn(input: MemberSignIn): Promise<MemberTokens> {
    return http.post("/auth/login", { body: input, auth: false, schema: memberTokensSchema });
  },

  /** `POST /auth/register`: for someone invited before they had a DANG account. */
  memberRegister(input: MemberRegister): Promise<MemberTokens> {
    return http.post("/auth/register", { body: input, auth: false, schema: memberTokensSchema });
  },

  /** `POST /admin-invites/accept`: must be signed in with the invited email. */
  async acceptAdminInvite(inviteToken: string, accessToken: string): Promise<void> {
    await http.post("/admin-invites/accept", { body: { token: inviteToken }, auth: false, token: accessToken });
  },

  /** Ends the member session used for accepting, so no member tokens are left behind. */
  async memberSignOut(accessToken: string): Promise<void> {
    await http.post("/auth/logout", { body: {}, auth: false, token: accessToken });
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
