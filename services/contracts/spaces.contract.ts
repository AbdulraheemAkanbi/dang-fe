import { z } from "zod";

/** Request and response shapes for `/spaces/*`. Grows one endpoint at a time. */

/** `POST /spaces` request body (from Swagger). */
export interface CreateSpaceInput {
  name: string;
  description: string;
  /** Category name as a plain string, e.g. "Business". */
  category: string;
  /** One string, not an array. */
  guidelines?: string;
  type: "CHANNEL" | "CIRCLE";
  minTier: string;
  isPrivate: boolean;
}

/** `PATCH /spaces/{id}` request body (from Swagger). Sent fields only. */
export interface UpdateSpaceInput {
  name?: string;
  description?: string;
  category?: string;
  /** One string, not an array. */
  guidelines?: string;
  minTier?: string;
  isPrivate?: boolean;
}

/** `POST /spaces/{id}/invite` request body. Only userId was needed in testing. */
export interface InviteMemberInput {
  userId?: string;
  email?: string;
}

/** `PATCH /spaces/{id}/members/{memberId}/role` request body. Seen values: MEMBER, LEADER. */
export interface AssignRoleInput {
  role: string;
}

/** Space as the API returns it (taken from a real POST /spaces response). */
export const spaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().nullish(),
  description: z.string().nullish(),
  category: z.string().nullish(),
  guidelines: z.union([z.string(), z.array(z.string())]).nullish(),
  type: z.string().nullish(),
  minTier: z.string().nullish(),
  isPrivate: z.boolean().nullish(),
  streamChannelId: z.string().nullish(),
  number: z.number().nullish(),
  coverImageUrl: z.string().nullish(),
  archivedAt: z.string().nullish(),
  createdById: z.string().nullish(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  memberCount: z.number().nullish(),
  moderatorCount: z.number().nullish(),
  postsThisWeek: z.number().nullish(),
  unreadCount: z.number().nullish(),
  isMember: z.boolean().nullish(),
  myRole: z.string().nullish(),
});
export type ApiSpace = z.infer<typeof spaceSchema>;

/**
 * One page of a list. The API moved `/spaces` and `/spaces/{id}/applications` to
 * `{ items, page, pageSize, total, totalPages, hasNext, hasPrevious }` (Dec 2026) and documents
 * `/spaces/{id}/members` as `{ items, nextCursor }`; a plain array (the old shape) is still read.
 */
export const pageOf = <T extends z.ZodType>(item: T) =>
  z.union([
    z.array(item).transform((items) => ({ items, hasNext: false, nextCursor: undefined as string | undefined })),
    z
      .object({
        items: z.array(item),
        hasNext: z.boolean().nullish(),
        page: z.number().nullish(),
        totalPages: z.number().nullish(),
        nextCursor: z.string().nullish(),
      })
      .transform((v) => ({
        items: v.items,
        hasNext: v.hasNext ?? (v.page != null && v.totalPages != null ? v.page < v.totalPages : false),
        nextCursor: v.nextCursor ?? undefined,
      })),
  ]);

/** `GET /spaces`: one page. */
export const spaceListSchema = pageOf(spaceSchema);

/** A space membership, as returned by join, invite, apply, applications and role endpoints. The members list uses `spaceMemberItemSchema` instead. */
export const spaceMemberSchema = z.object({
  id: z.string(),
  spaceId: z.string(),
  userId: z.string(),
  /** Seen so far: "ADMIN", "MEMBER". */
  role: z.string(),
  /** Seen so far: "APPROVED". */
  status: z.string(),
  invitedBy: z.string().nullish(),
  joinedAt: z.string().nullish(),
  /** Only present in the members list. */
  user: z
    .object({
      id: z.string(),
      profile: z
        .object({
          displayName: z.string().nullish(),
          handle: z.string().nullish(),
          avatarUrl: z.string().nullish(),
        })
        .nullish(),
    })
    .nullish(),
});
export type ApiSpaceMember = z.infer<typeof spaceMemberSchema>;

/**
 * `GET /spaces/{id}/applications`: one page of memberships. Swagger lists `page`/`pageSize` for it
 * since Dec 2026; `pageOf` reads both that page and the older plain array. The members list has its
 * own cursor page (`spaceMemberPageSchema`).
 */
export const spaceMemberListSchema = pageOf(spaceMemberSchema);

/** One row of GET /spaces/{id}/members (real response). No spaceId or status here. */
export const spaceMemberItemSchema = z.object({
  id: z.string(),
  userId: z.string(),
  /** MEMBER or MODERATOR. */
  role: z.string(),
  joinedAt: z.string().nullish(),
  user: z
    .object({
      id: z.string(),
      profile: z
        .object({
          displayName: z.string().nullish(),
          handle: z.string().nullish(),
          avatarUrl: z.string().nullish(),
        })
        .nullish(),
    })
    .nullish(),
});
export type ApiSpaceMemberItem = z.infer<typeof spaceMemberItemSchema>;

/** `GET /spaces/{id}/members` returns { items, nextCursor }. */
export const spaceMemberPageSchema = z.object({
  items: z.array(spaceMemberItemSchema),
  nextCursor: z.string().nullish(),
});
export type ApiSpaceMemberPage = z.infer<typeof spaceMemberPageSchema>;

/** One step of the strike ladder in GET /spaces/{id}/rules. */
export const strikeStepSchema = z.object({
  strike: z.number(),
  /** Seen: "WARNING", "MUTE", "REMOVAL". */
  consequence: z.string(),
  muteHours: z.number().nullish(),
  detail: z.string().nullish(),
});

/** `GET /spaces/{id}/rules` (real response from a circle). Channels return empty lists and null `posting` / `strikes`. */
export const spaceRulesSchema = z.object({
  spaceId: z.string(),
  guidelines: z.array(z.string()),
  mustAccept: z.boolean(),
  /** Published rules. Empty in the only response seen so far, so the item shape is unknown. */
  rules: z.array(z.unknown()),
  posting: z
    .object({
      /** Seen: "ALL_MEMBERS". */
      whoCanPost: z.string(),
      slowModeSeconds: z.number(),
      quietPeriodHours: z.number(),
      linksAllowed: z.boolean(),
      mediaAllowed: z.boolean(),
      voiceNotesAllowed: z.boolean(),
    })
    .nullable(),
  strikes: z
    .object({
      resetAfterDays: z.number(),
      ladder: z.array(strikeStepSchema),
    })
    .nullable(),
});
export type ApiSpaceRules = z.infer<typeof spaceRulesSchema>;
