import { z } from "zod";

/** `GET /admin/members/{id}`: a member in full (real response). */
export const adminMemberDetailSchema = z.object({
  /** The user's id. Same as `userId` on a space membership. */
  id: z.string(),
  memberNumber: z.string().nullish(),
  /** Seen: "ADMIN". */
  role: z.string().nullish(),
  createdAt: z.string().nullish(),
  lastActiveAt: z.string().nullish(),
  suspendedUntil: z.string().nullish(),
  bannedAt: z.string().nullish(),
  authIdentity: z
    .object({
      email: z.string().nullish(),
      phone: z.string().nullish(),
      isEmailVerified: z.boolean().nullish(),
      twoFactorEnabled: z.boolean().nullish(),
    })
    .nullish(),
  profile: z
    .object({
      displayName: z.string().nullish(),
      handle: z.string().nullish(),
      avatarUrl: z.string().nullish(),
      bio: z.string().nullish(),
      city: z.string().nullish(),
      country: z.string().nullish(),
      industry: z.string().nullish(),
      businessStage: z.string().nullish(),
      /** Seen: "FREE". The list endpoint also mentions BABY, BOSS, LEADER. */
      membershipTier: z.string().nullish(),
      innerCircle: z.boolean().nullish(),
      timezone: z.string().nullish(),
      onboardingCompletedAt: z.string().nullish(),
    })
    .nullish(),
  streak: z
    .object({
      currentStreak: z.number().nullish(),
      longestStreak: z.number().nullish(),
    })
    .nullish(),
  /** Empty in the only response seen, so the item shape is unknown. */
  subscriptions: z.array(z.unknown()).nullish(),
  /** Seen: "active". The list endpoint also mentions inactive, suspended, banned. */
  status: z.string().nullish(),
  engagement: z
    .object({
      percent: z.number().nullish(),
      activeDays: z.number().nullish(),
      windowDays: z.number().nullish(),
      breakdown: z
        .object({
          engagement: engagementPartSchema(),
          content: engagementPartSchema(),
          community: engagementPartSchema(),
          changePercent: z.number().nullish(),
        })
        .nullish(),
    })
    .nullish(),
  counts: z
    .object({
      posts: z.number().nullish(),
      followers: z.number().nullish(),
      following: z.number().nullish(),
      spaces: z.number().nullish(),
      connections: z.number().nullish(),
    })
    .nullish(),
  moderation: z
    .object({
      strikes: z.number().nullish(),
      onFinalWarning: z.boolean().nullish(),
      warnings: z.number().nullish(),
      suspensions: z.number().nullish(),
      bans: z.number().nullish(),
      openCases: z.number().nullish(),
    })
    .nullish(),
});
export type ApiAdminMemberDetail = z.infer<typeof adminMemberDetailSchema>;

/** One part of the engagement breakdown (engagement, content or community). */
function engagementPartSchema() {
  return z
    .object({
      percent: z.number().nullish(),
      activeDays: z.number().nullish(),
      previousPercent: z.number().nullish(),
    })
    .nullish();
}
