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

/** A space membership. From POST /spaces/{id}/join and GET /spaces/{id}/members (real responses). */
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

/** `GET /spaces/{id}/members` (cursor) and `/applications` (pages): one page. */
export const spaceMemberListSchema = pageOf(spaceMemberSchema);
