import { z } from "zod";

/**
 * Request and response shapes for `/admin/auth/*` and the `/auth/*` endpoints admins use.
 * Each response has a zod schema so the service validates what the API sends; types are
 * inferred from the schemas, so there is one source of truth.
 */

/* ---------- Shared ---------- */

/** Staff roles. Anything else the API sends is kept as "OTHER" rather than failing sign-in. */
export const STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "MODERATOR", "EDITOR"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number] | "OTHER";

const staffRole = z
  .string()
  .transform((role): StaffRole => {
    const upper = role.toUpperCase().replace(/[\s-]+/g, "_");
    return (STAFF_ROLES as readonly string[]).includes(upper) ? (upper as StaffRole) : "OTHER";
  });

export const ROLE_LABEL: Record<StaffRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  EDITOR: "Editor",
  OTHER: "Staff",
};

/** Unset profile fields come back as `null`, so every optional field is nullish. */
export const profileSchema = z.object({
  displayName: z.string().nullish(),
  handle: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  timezone: z.string().nullish(),
});

/** `UserResponseDto` */
export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: staffRole,
  membershipTier: z.string().nullish(),
  isEmailVerified: z.boolean(),
  twoFactorEnabled: z.boolean(),
  // Documented as required, but sign-in responses leave it out.
  createdAt: z.string().optional(),
  profile: profileSchema.nullish(),
});
export type ApiUser = z.infer<typeof userSchema>;

/** `AuthResponseDto`: what sign-in step 2 and refresh return. */
export const authResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  user: userSchema,
  /** false when "Remember me" was off: a short session (12 hours) that should end with the tab. */
  persistent: z.boolean().optional(),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

/* ---------- /admin/auth ---------- */

export interface AdminLoginInput {
  email: string;
  password: string;
  /** Authenticator code, only when the account has two-factor on. */
  totp?: string;
}

/** Step 1 returns a challenge token for step 2. Other fields are optional extras. */
export const loginChallengeSchema = z.object({
  challengeToken: z.string().min(1),
  expiresAt: z.string().optional(),
  email: z.string().optional(),
});
export type LoginChallenge = z.infer<typeof loginChallengeSchema>;

/** Resend may issue a fresh challenge for the new code; when it does, step 2 must use it. */
export const resendChallengeSchema = z.object({ challengeToken: z.string().min(1).optional() }).optional();

export interface VerifyLoginInput {
  challengeToken: string;
  /** Six-digit code emailed to the admin. */
  code: string;
  /** true: a normal session (refresh tokens last days). false: 12 hours since the last refresh. */
  rememberMe: boolean;
}

export interface AdminLogoutInput {
  /** Every device, not just this one. */
  allSessions?: boolean;
}

/** The signed-in admin as the app uses it. */
export interface CurrentAdmin {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  avatarUrl?: string;
  twoFactorEnabled: boolean;
}

/**
 * `GET /admin/auth/me` is documented only as "role, name, two-factor status", so this accepts
 * the user shape (`profile.displayName`) or a flat `name` / `displayName`, optionally wrapped in
 * `user`, and normalises it to `CurrentAdmin`.
 */
export const currentAdminSchema = z
  .preprocess(
    (value) => (typeof value === "object" && value !== null && "user" in value ? (value as { user: unknown }).user : value),
    z.object({
      id: z.string(),
      email: z.string(),
      role: staffRole,
      name: z.string().nullish(),
      displayName: z.string().nullish(),
      avatarUrl: z.string().nullish(),
      twoFactorEnabled: z.boolean().nullish(),
      mfaEnabled: z.boolean().nullish(),
      profile: profileSchema.partial().nullish(),
    }),
  )
  .transform(
    (u): CurrentAdmin => ({
      id: u.id,
      email: u.email,
      role: u.role,
      name: u.name ?? u.displayName ?? u.profile?.displayName ?? u.email.split("@")[0] ?? u.email,
      avatarUrl: u.avatarUrl ?? u.profile?.avatarUrl ?? undefined,
      twoFactorEnabled: u.twoFactorEnabled ?? u.mfaEnabled ?? false,
    }),
  );

/* ---------- /auth (password and two-factor) ---------- */

export interface ResetPasswordInput {
  /** Token from the emailed reset link (admins get a link, not a code). */
  token: string;
  newPassword: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export const acceptedSchema = z.object({ accepted: z.boolean() });
export const resetDoneSchema = z.object({ reset: z.boolean() });

/* ---------- Accepting an admin invite (done with a member session) ---------- */

/** Only the tokens matter here; the member's profile isn't used. */
export const memberTokensSchema = z.object({ accessToken: z.string().min(1), refreshToken: z.string().min(1) });
export type MemberTokens = z.infer<typeof memberTokensSchema>;

export interface MemberSignIn {
  email: string;
  password: string;
  /** Only when the account has two-factor on. */
  totp?: string;
}

export interface MemberRegister {
  email: string;
  password: string;
  displayName: string;
}

export const mfaSetupSchema = z.object({
  /** Base32 secret for typing into an authenticator app. */
  secret: z.string(),
  /** otpauth:// URI to show as a QR code. */
  otpauthUrl: z.string(),
});
export type MfaSetup = z.infer<typeof mfaSetupSchema>;

/** Only these roles can turn on two-factor (`/auth/mfa/*` is Admin/Super Admin). */
export const MFA_ROLES: readonly StaffRole[] = ["SUPER_ADMIN", "ADMIN"];
export const canUseMfa = (role: StaffRole | undefined): boolean => !!role && MFA_ROLES.includes(role);

export const mfaStatusSchema = z.object({ enabled: z.boolean() });
export const mfaTokenSchema = z.object({ mfaToken: z.string() });
