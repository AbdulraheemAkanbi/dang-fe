import {
  authResponseSchema,
  currentAdminSchema,
  loginChallengeSchema,
  resendChallengeSchema,
  type AdminLoginInput,
  type AdminLogoutInput,
  type AuthResponse,
  type CurrentAdmin,
  type LoginChallenge,
  type VerifyLoginInput,
} from "./contracts/auth.contract";
import { http } from "./core/http-client";
import { tokenStore } from "./core/token-store";

/** `/admin/auth`: staff sign-in (password, then an emailed code), the session and who is signed in. */
export const adminAuthService = {
  /** Step 1. Emails a 6-digit code and returns the challenge for step 2 (valid 10 minutes). */
  login(input: AdminLoginInput): Promise<LoginChallenge> {
    return http.post("/admin/auth/login", { body: input, auth: false, schema: loginChallengeSchema });
  },

  /**
   * Emails a new code (one every 45 seconds, with a cap). Resolves to the challenge token the new
   * code belongs to: a fresh one if the API issued it, otherwise the one passed in.
   */
  async resendCode(challengeToken: string): Promise<string> {
    const res = await http.post("/admin/auth/login/resend", { body: { challengeToken }, auth: false, schema: resendChallengeSchema });
    if (process.env.NODE_ENV === "development")
      console.info(`[api] resend: ${res?.challengeToken ? "new challenge token issued" : "same challenge token kept"}`);
    return res?.challengeToken ?? challengeToken;
  },

  /** Step 2. Trades the emailed code for access and refresh tokens. */
  verifyCode(input: VerifyLoginInput): Promise<AuthResponse> {
    return http.post("/admin/auth/login/verify", { body: input, auth: false, schema: authResponseSchema });
  },

  me(signal?: AbortSignal): Promise<CurrentAdmin> {
    return http.get("/admin/auth/me", { signal, schema: currentAdminSchema });
  },

  /** Ends this session (or every session) on the server. */
  logout({ allSessions = false }: AdminLogoutInput = {}): Promise<void> {
    const refreshToken = allSessions ? undefined : tokenStore.get()?.refreshToken;
    return http.post("/admin/auth/logout", { body: { refreshToken, allSessions } });
  },
};
