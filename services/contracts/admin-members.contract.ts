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

/** One row of `GET /admin/members` (real response). */
export const adminMemberRowSchema = z.object({
  /** The user's id. Same as `userId` on a space membership. */
  id: z.string(),
  memberNumber: z.string().nullish(),
  displayName: z.string().nullish(),
  handle: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  email: z.string().nullish(),
  city: z.string().nullish(),
  /** FREE, BABY, BOSS or LEADER. */
  tier: z.string().nullish(),
  innerCircle: z.boolean().nullish(),
  role: z.string().nullish(),
  /** active, inactive, suspended or banned. */
  status: z.string().nullish(),
  suspendedUntil: z.string().nullish(),
  joinedAt: z.string().nullish(),
  lastActiveAt: z.string().nullish(),
  engagementPercent: z.number().nullish(),
});
export type ApiAdminMemberRow = z.infer<typeof adminMemberRowSchema>;

/** `GET /admin/members` returns a page with totals and a count per status. */
export const adminMemberPageSchema = z.object({
  items: z.array(adminMemberRowSchema),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
  statusCounts: z
    .object({
      all: z.number(),
      active: z.number(),
      inactive: z.number(),
      suspended: z.number(),
      banned: z.number(),
    })
    .nullish(),
});
export type ApiAdminMemberPage = z.infer<typeof adminMemberPageSchema>;

/** Query params for `GET /admin/members` (from Swagger). */
export interface ListAdminMembersParams {
  /** 1-based. Default 1. */
  page?: number;
  /** Default 20. */
  pageSize?: number;
  /** Free-text search. Also matches a member ID. */
  q?: string;
  status?: "all" | "active" | "inactive" | "suspended" | "banned";
  tier?: "FREE" | "BABY" | "BOSS" | "LEADER";
  joinedFrom?: string;
  joinedTo?: string;
  sort?: "joined_desc" | "joined_asc" | "last_active" | "name" | "engagement";
}

/** One KPI card in `GET /admin/members/stats`. Compared with the previous period. */
const statCardSchema = z.object({
  value: z.number(),
  previous: z.number().nullish(),
  change: z.number().nullish(),
  /** Null when there is no previous period to compare with. */
  changePercent: z.number().nullish(),
});

/** `GET /admin/members/stats` (real response). It takes no parameters. */
export const adminMemberStatsSchema = z.object({
  cards: z.object({
    totalMembers: statCardSchema,
    activeMembers: statCardSchema,
    membershipRevenue: statCardSchema.extend({
      currency: z.string().nullish(),
    }),
    expiringSoon: statCardSchema,
  }),
  total: z.number().nullish(),
  newThisMonth: z.number().nullish(),
  newLastMonth: z.number().nullish(),
  active: z.number().nullish(),
  inactive: z.number().nullish(),
  suspended: z.number().nullish(),
  banned: z.number().nullish(),
  /** One row per tier: FREE, BABY, BOSS, LEADER. */
  tiers: z.array(z.object({ tier: z.string(), count: z.number() })),
  needsAttention: z
    .object({
      flagged: z.number().nullish(),
      onFinalWarning: z.number().nullish(),
      failedPayments: z.number().nullish(),
      expiringIn7Days: z.number().nullish(),
      suspended: z.number().nullish(),
    })
    .nullish(),
});
export type ApiAdminMemberStats = z.infer<typeof adminMemberStatsSchema>;

/** One entry of `GET /admin/members/{id}/activity` (real response). */
export const adminMemberActivityItemSchema = z.object({
  id: z.string(),
  /**
   * Seen: POSTED, REPLIED, JOINED_SPACE, LESSON_COMPLETED, JOINED_DANG.
   * The description also mentions event RSVPs and check-ins, completed courses and
   * membership changes, whose kind names have not been seen yet.
   */
  kind: z.string(),
  at: z.string(),
  title: z.string(),
  detail: z.string().nullish(),
  /** What the entry points at (post, space, course). Null for "Joined DANG community". */
  ref: z.object({ type: z.string(), id: z.string() }).nullish(),
});
export type ApiAdminMemberActivityItem = z.infer<
  typeof adminMemberActivityItemSchema
>;

/** `GET /admin/members/{id}/activity` returns { items, nextBefore }, newest first. */
export const adminMemberActivityPageSchema = z.object({
  items: z.array(adminMemberActivityItemSchema),
  /** Pass as `before` to get the next older page. Null on the last page. */
  nextBefore: z.string().nullish(),
});
export type ApiAdminMemberActivityPage = z.infer<
  typeof adminMemberActivityPageSchema
>;

/** Query params for `GET /admin/members/{id}/activity` (from Swagger). */
export interface ListAdminMemberActivityParams {
  /** Return items older than this (the previous page's `nextBefore`). Omit for the newest. */
  before?: string;
  /** Default 20. The overview's Recent Activity uses 4. */
  limit?: number;
}

/** One space in `GET /admin/members/{id}/community` (real response). */
export const adminMemberSpaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().nullish(),
  /** Seen: "CHANNEL". */
  type: z.string().nullish(),
  category: z.string().nullish(),
  coverImageUrl: z.string().nullish(),
  memberCount: z.number().nullish(),
  /** Seen: "MEMBER". A moderator is expected to be "MODERATOR". */
  role: z.string().nullish(),
  joinedAt: z.string().nullish(),
});
export type ApiAdminMemberSpace = z.infer<typeof adminMemberSpaceSchema>;

/** `GET /admin/members/{id}/community`: spaces (up to 50, newest first) and events. Archived spaces are left out. */
export const adminMemberCommunitySchema = z.object({
  spaces: z.object({
    total: z.number(),
    items: z.array(adminMemberSpaceSchema),
  }),
  events: z
    .object({
      total: z.number().nullish(),
      /** Events the member checked in at. */
      attended: z.number().nullish(),
      /** Empty in the only response seen, so the item shape is unknown. */
      items: z.array(z.unknown()),
    })
    .nullish(),
});
export type ApiAdminMemberCommunity = z.infer<
  typeof adminMemberCommunitySchema
>;

/** `POST /admin/members/{id}/message` request body (from Swagger). The 201 response has no documented shape. */
export interface SendMemberMessageInput {
  channel: "IN_APP" | "EMAIL" | "BOTH";
  /** Up to 150 characters. */
  subject: string;
  /** Plain text, up to 5000 characters. Line breaks are kept. */
  body: string;
  /** Upload id of a confirmed MEMBER_MESSAGE_ATTACHMENT upload (PDF, JPG, PNG or WebP, up to 5 MB). */
  attachmentUploadId?: string;
}

/** `POST /admin/members/{id}/change-plan` request body (from Swagger). The 200 response has no documented shape. */
export interface ChangeMemberPlanInput {
  /** A published plan with a price (uuid). */
  planId: string;
  /** Omit to keep the current cycle. Required for a FREE member (the cycle of their checkout link). */
  billingCycle?: "MONTHLY" | "ANNUAL";
}

/** `POST /admin/members/{id}/warn` request body (from Swagger). A warning is a strike; the third in 30 days suspends for 7 days. The 200 response has no documented shape. */
export interface WarnMemberInput {
  /**
   * The id of an active report reason (GET /admin/settings/report-reasons), or one of the original
   * codes: THREATS, HARASSMENT, SPAM, IMPERSONATION, PRIVACY, MISINFORMATION, OFF_TOPIC, OTHER.
   */
  reason: string;
  /** The exact words the member will read. Up to 1000 characters. */
  memberMessage?: string;
  /** For other admins only, shown on the action log line. Up to 1000 characters. */
  internalNote?: string;
}

/** `POST /admin/members/{id}/suspend` request body (from Swagger). A suspended member can read but not post, reply or message. The 200 response has no documented shape. */
export interface SuspendMemberInput {
  /** The id of an active report reason, or one of the original codes (THREATS, HARASSMENT, SPAM, IMPERSONATION, PRIVACY, MISINFORMATION, OFF_TOPIC, OTHER). */
  reason: string;
  /** The exact words the member will read. Up to 1000 characters. */
  memberMessage?: string;
  /** For other admins only. Up to 1000 characters. */
  internalNote?: string;
  /** 24 hours, 7 days, 30 days, or CUSTOM (then `endsAt` is required). */
  duration: "H24" | "D7" | "D30" | "CUSTOM";
  /** ISO 8601, at most 365 days ahead. Required when `duration` is CUSTOM. */
  endsAt?: string;
}
