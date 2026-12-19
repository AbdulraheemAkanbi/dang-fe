import {
  spacePostPageSchema,
  type ApiSpacePostPage,
  type ListSpacePostsParams,
  type RejectPostInput,
} from "./contracts/space-posts.contract";
import { http } from "./core/http-client";

const enc = encodeURIComponent;

/** The parts of `/posts` the dashboard's space page uses: a space's feed and its review queue. */
export const spacePostsService = {
  /** [Member] Top-level posts in a space. */
  list(
    spaceId: string,
    params: ListSpacePostsParams = {},
  ): Promise<ApiSpacePostPage> {
    return http.get(`/posts/space/${enc(spaceId)}`, {
      query: { ...params },
      schema: spacePostPageSchema,
    });
  },

  /** [Admin/Space moderator] Posts waiting for review in a space, oldest first. */
  pending(
    spaceId: string,
    params: ListSpacePostsParams = {},
  ): Promise<ApiSpacePostPage> {
    return http.get(`/posts/space/${enc(spaceId)}/pending`, {
      query: { ...params },
      schema: spacePostPageSchema,
    });
  },

  /** [Admin/Space moderator] Approve a pending post so it publishes to its space. Takes no body. */
  approve(id: string): Promise<void> {
    return http.patch(`/posts/${enc(id)}/approve`);
  },

  /** [Admin/Space moderator] Reject a pending post with a reason shown to its author. */
  reject(id: string, input: RejectPostInput): Promise<void> {
    return http.patch(`/posts/${enc(id)}/reject`, { body: input });
  },
};
