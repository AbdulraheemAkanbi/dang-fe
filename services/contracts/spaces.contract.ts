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

/** `GET /spaces` returns a plain array. */
export const spaceListSchema = z.array(spaceSchema);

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

/** Plain array of memberships, used by `GET /spaces/{id}/applications`. The members list returns a page (`spaceMemberPageSchema`). */
export const spaceMemberListSchema = z.array(spaceMemberSchema);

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
