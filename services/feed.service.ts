import type { CreateFeedPostInput, FeedTab, ThreadSort } from "@/features/feed/types";
import { ApiError } from "./core/api-error";
import { http } from "./core/http-client";
import { feedPageSchema, nearbySchema, postSchema, repostSchema, threadSchema, trendingSchema, userSearchSchema } from "./contracts/feed.contract";
import type { ApiSpace } from "./contracts/spaces.contract";
import { spacesService } from "./spaces.service";
import { uploadsService } from "./uploads.service";

const enc = encodeURIComponent;
const PAGE = 20;

/** All Sisters is the built-in space every member sees (a post without `spaceId` goes there). */
export const isAllSisters = (s: Pick<ApiSpace, "name" | "slug" | "type">) =>
  /^all[\s-_]?sisters$/i.test(s.slug ?? "") || /^all sisters$/i.test(s.name.trim()) || /^(DEFAULT|SYSTEM|GLOBAL)$/i.test(s.type ?? "");

export const feedService = {
  /** For you = every space she can see; Following = named posts by members she follows. */
  feed(tab: FeedTab, cursor: string | undefined, signal?: AbortSignal) {
    return http.get("/posts/feed", { query: { tab, cursor, limit: PAGE, sort: "NEW" }, signal, schema: feedPageSchema });
  },

  /** The post and one page of replies (a pinned reply first). */
  thread(id: string, sort: ThreadSort, cursor: string | undefined, signal?: AbortSignal) {
    return http.get(`/posts/${enc(id)}/thread`, { query: { sort, cursor, limit: PAGE }, signal, schema: threadSchema });
  },

  trending(signal?: AbortSignal) {
    return http.get("/posts/trending", { signal, schema: trendingSchema });
  },

  nearby(signal?: AbortSignal) {
    return http.get("/users/nearby", { query: { page: 1, pageSize: 3 }, signal, schema: nearbySchema });
  },

  searchMembers(q: string, signal?: AbortSignal) {
    return http.get("/users/search", { query: { q, page: 1, pageSize: 6 }, signal, schema: userSearchSchema });
  },

  /**
   * As yourself: `POST /posts` (photos, anonymous, any space; replies use `parentId`).
   * As DANG: `POST /admin/spaces/{id}/posts`, text only, live at once, members see DANG.
   */
  async create(input: CreateFeedPostInput): Promise<void> {
    if (input.as === "dang") {
      const spaceId = input.spaceId ?? (await feedService.allSistersId());
      await http.post(`/admin/spaces/${enc(spaceId)}/posts`, { body: { body: input.body } });
      return;
    }
    const mediaUploadIds = [];
    for (const f of input.files ?? []) mediaUploadIds.push(await uploadsService.upload(f, "POST_MEDIA"));
    await http.post("/posts", {
      body: {
        body: input.body,
        contentType: "TEXT",
        spaceId: input.parentId ? undefined : input.spaceId,
        parentId: input.parentId,
        isAnonymous: input.anonymous || undefined,
        mediaUploadIds: mediaUploadIds.length ? mediaUploadIds : undefined,
      },
      schema: postSchema,
    });
  },

  /** The All Sisters space's id (posting as DANG needs one). */
  async allSistersId(): Promise<string> {
    const hit = (await spacesService.getSpaces()).find(isAllSisters);
    if (!hit) throw new ApiError(404, "Couldn’t find the All Sisters space. Pick a space to post in.");
    return hit.id;
  },

  like(id: string, on: boolean) {
    return on ? http.post(`/posts/${enc(id)}/reactions`, { body: { type: "LIKE" } }) : http.delete(`/posts/${enc(id)}/reactions/LIKE`);
  },

  save(id: string, on: boolean) {
    return on ? http.post(`/posts/${enc(id)}/save`) : http.delete(`/posts/${enc(id)}/save`);
  },

  /** Reposts to your own profile. Returns the repost's id (for taking it back). */
  repost(id: string) {
    return http.post(`/posts/${enc(id)}/repost`, { body: {}, schema: repostSchema });
  },

  unrepost(repostId: string) {
    return http.delete(`/posts/reposts/${enc(repostId)}`);
  },

  /** One pinned post per space. */
  pin(id: string, on: boolean) {
    return http.patch(`/posts/${enc(id)}/${on ? "pin" : "unpin"}`);
  },

  /** Hidden for everyone, kept for the record; the author is told the reason. */
  remove(id: string, reason: string, alsoWarn: boolean) {
    return http.post(`/admin/posts/${enc(id)}/remove`, { body: { reason, alsoWarn } });
  },

  /** A strike (the third in 30 days suspends for 7 days). Not possible for anonymous posts. */
  warn(memberId: string, reason: string, memberMessage?: string) {
    return http.post(`/admin/members/${enc(memberId)}/warn`, { body: { reason, memberMessage: memberMessage?.trim() || undefined } });
  },

  follow(userId: string, on: boolean) {
    return on ? http.post(`/users/${enc(userId)}/follow`) : http.delete(`/users/${enc(userId)}/follow`);
  },
};
