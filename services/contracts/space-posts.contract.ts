import { z } from "zod";

/** A post in `GET /posts/space/{spaceId}` (real response). Pending posts are expected to look the same. */
export const spacePostSchema = z.object({
  id: z.string(),
  spaceId: z.string().nullish(),
  body: z.string().nullish(),
  contentType: z.string().nullish(),
  mediaUrls: z.array(z.string()).nullish(),
  hashtags: z.array(z.string()).nullish(),
  isAnonymous: z.boolean().nullish(),
  isPinned: z.boolean().nullish(),
  /** PUBLISHED, or a pending status on the review queue. */
  status: z.string().nullish(),
  publishedAt: z.string().nullish(),
  submittedAt: z.string().nullish(),
  createdAt: z.string().nullish(),
  /** True when an admin posted as DANG. */
  postedAsTeam: z.boolean().nullish(),
  /** Null for anonymous posts. */
  author: z
    .object({
      id: z.string(),
      displayName: z.string().nullish(),
      handle: z.string().nullish(),
      avatarUrl: z.string().nullish(),
      badge: z.string().nullish(),
    })
    .nullish(),
  replyCount: z.number().nullish(),
  reactionCount: z.number().nullish(),
  likedByMe: z.boolean().nullish(),
});
export type ApiSpacePost = z.infer<typeof spacePostSchema>;

/** `GET /posts/space/{spaceId}` and `.../pending` return a cursor page. */
export const spacePostPageSchema = z.object({
  items: z.array(spacePostSchema),
  nextCursor: z.string().nullish(),
  hasNext: z.boolean().nullish(),
  hasPrevious: z.boolean().nullish(),
});
export type ApiSpacePostPage = z.infer<typeof spacePostPageSchema>;

/** Query params for the two lists. `search` on the pending queue is assumed; the Swagger screenshot didn't show it. */
export interface ListSpacePostsParams {
  cursor?: string;
  limit?: number;
}

/** `PATCH /posts/{id}/reject` request body (from Swagger). */
export interface RejectPostInput {
  /** At least 3 characters. Shown to the author. */
  reason: string;
}
