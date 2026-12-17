import { z } from "zod";
import type { FeedAuthor, FeedMedia, FeedPage, FeedPost, Nearby, NearbyMember, Thread, Trending, TrendingSpace, TrendingTag } from "@/features/feed/types";
import { at, body, bool, imageUrl, isObj, num, rows, str } from "./moderation.contract";

/**
 * The members' feed (`/posts/*`). Swagger documents no response bodies for these, so every parser is
 * tolerant: it reads the likely spellings and normalises to `features/feed/types.ts`. Tighten once
 * real payloads have been seen.
 */

/** Dang Hub bodies are HTML: keep the paragraphs, drop the tags. */
function plain(html: string): string {
  if (!/<[a-z][\s\S]*>/i.test(html)) return html;
  return html
    .replace(/<\/(p|h[1-6]|li|div)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const VIDEO = /\.(mp4|mov|webm|m3u8)(\?|$)/i;
const TAG = /(?:^|\s)#(\w+)/g;

function toMedia(p: unknown): FeedMedia[] {
  const out: FeedMedia[] = [];
  const add = (v: unknown) => {
    const url = typeof v === "string" ? v : str(v, "url", "src", "mediaUrl", "publicUrl");
    if (!url || out.some((m) => m.url === url)) return;
    const type = (isObj(v) ? str(v, "type", "kind", "mimeType", "contentType") : undefined)?.toLowerCase() ?? "";
    out.push({ url, kind: type.includes("video") || VIDEO.test(url) ? "video" : "image" });
  };
  for (const k of ["mediaUrls", "media", "images", "attachments"]) {
    const list = at(p, k);
    if (Array.isArray(list)) list.forEach(add);
  }
  if (!out.length) add(str(p, "mediaUrl", "imageUrl"));
  return out;
}

function toAuthor(p: unknown, anonymous: boolean): FeedAuthor {
  const a = at(p, "author") ?? at(p, "user") ?? {};
  const isDang = Boolean(bool(p, "postedAsTeam", "isTeamPost", "asTeam", "isOfficial", "author.isTeam", "author.isOfficial") || str(p, "postedAs")?.toUpperCase() === "TEAM");
  if (anonymous) return { id: null, name: "Anonymous Sister", verified: false, isDang: false };
  if (isDang) return { id: null, name: "DANG", handle: "dang", verified: true, isDang: true };
  return {
    id: str(a, "id", "userId") ?? str(p, "authorId", "userId") ?? null,
    name: str(a, "displayName", "name", "fullName", "profile.displayName") ?? str(a, "handle", "profile.handle") ?? "Member",
    handle: str(a, "handle", "username", "profile.handle"),
    avatarUrl: str(a, "avatarUrl", "photoUrl", "profile.avatarUrl"),
    verified: Boolean(bool(a, "isVerified", "verified", "profile.isVerified") || str(a, "badge")),
    badge: str(a, "badge"),
    tier: str(a, "membershipTier", "tier", "plan")?.toUpperCase(),
    isDang: false,
  };
}

/** One post or reply. */
export function toPost(raw: unknown): FeedPost {
  const p = isObj(raw) && isObj(raw.post) && !str(raw, "body") ? raw.post : raw;
  const anonymous = Boolean(bool(p, "isAnonymous", "anonymous"));
  const text = plain(str(p, "body", "text", "content") ?? "");
  const type = str(p, "contentType")?.toUpperCase() ?? "TEXT";
  const title = str(p, "title");
  const tagField = at(p, "hashtags") ?? at(p, "tags");
  const hashtags = Array.isArray(tagField)
    ? tagField.map((t) => (typeof t === "string" ? t : str(t, "tag", "name", "label") ?? "")).filter(Boolean).map((t) => t.replace(/^#/, ""))
    : [...text.matchAll(TAG)].map((m) => m[1]!);
  const reactions = at(p, "reactions") ?? at(p, "reactionCounts");
  const myReactions = at(p, "myReactions") ?? at(p, "viewerReactions");
  const likedFromList = Array.isArray(myReactions) && myReactions.some((r) => String(isObj(r) ? r.type : r).toUpperCase() === "LIKE");
  const spaceName = str(p, "space.name", "spaceName");
  const repliers = rows(p, "recentRepliers", "replyAuthors", "repliers").map((r) => ({
    name: str(r, "displayName", "name", "profile.displayName", "handle") ?? "Member",
    avatarUrl: str(r, "avatarUrl", "profile.avatarUrl"),
  }));
  return {
    id: str(p, "id") ?? "",
    parentId: str(p, "parentId"),
    body: text,
    hub: title && ["ARTICLE", "VIDEO", "AUDIO"].includes(type) ? { type, title, coverUrl: imageUrl(p) } : undefined,
    createdAt: str(p, "publishedAt", "createdAt") ?? new Date(0).toISOString(),
    anonymous,
    author: toAuthor(p, anonymous),
    space: spaceName ? { id: str(p, "space.id", "spaceId"), name: spaceName } : undefined,
    hashtags: [...new Set(hashtags)],
    media: toMedia(p),
    likes: num(p, "likeCount", "likesCount", "reactionCount", "reactionsCount", "counts.likes", "counts.reactions", "_count.reactions") ?? (isObj(reactions) ? num(reactions, "LIKE", "like") : undefined) ?? 0,
    replies: num(p, "replyCount", "repliesCount", "commentCount", "counts.replies", "_count.replies") ?? 0,
    reposts: num(p, "repostCount", "repostsCount", "counts.reposts", "_count.reposts") ?? 0,
    saves: num(p, "saveCount", "savesCount", "bookmarkCount", "counts.saves", "_count.saves") ?? 0,
    views: num(p, "viewCount", "viewsCount", "views", "counts.views") ?? 0,
    liked: Boolean(bool(p, "likedByMe", "isLiked", "liked", "hasLiked", "viewer.liked", "viewerHasLiked") || likedFromList || str(p, "myReaction", "viewerReaction")?.toUpperCase() === "LIKE"),
    saved: Boolean(bool(p, "savedByMe", "isSaved", "saved", "hasSaved", "viewer.saved", "viewerHasSaved")),
    reposted: Boolean(bool(p, "repostedByMe", "isReposted", "reposted", "hasReposted", "viewer.reposted")),
    pinned: Boolean(bool(p, "isPinned", "pinned") || str(p, "pinnedAt")),
    reportCount: num(p, "reportCount", "reportsCount", "openReports", "_count.reports") ?? (bool(p, "isReported", "reported") ? 1 : 0),
    status: str(p, "status")?.toUpperCase(),
    repliers,
  };
}

const cursorPage = (v: unknown): FeedPage => {
  const items = rows(v, "items", "posts", "replies").map(toPost).filter((p) => p.id);
  const nextCursor = str(v, "nextCursor", "cursor.next", "meta.nextCursor") ?? null;
  return { items, nextCursor, hasNext: Boolean(bool(v, "hasNext", "hasMore") ?? nextCursor) && Boolean(nextCursor) };
};

/** `GET /posts/feed`: `{ items, nextCursor, hasNext, hasPrevious }`. */
export const feedPageSchema = z.unknown().transform(cursorPage);

/** `GET /posts/{id}/thread`: `{ post, replies, nextCursor, hasNext, hasPrevious }`. */
export const threadSchema = z.unknown().transform((v): Thread => {
  const b = body(v);
  const replies = rows(b, "replies", "items").map(toPost).filter((p) => p.id);
  const nextCursor = str(b, "nextCursor") ?? null;
  return { post: toPost(at(b, "post") ?? b), items: replies, nextCursor, hasNext: Boolean(bool(b, "hasNext") ?? nextCursor) && Boolean(nextCursor) };
});

export const postSchema = z.unknown().transform((v) => toPost(body(v)));

/** `GET /posts/trending`: top hashtags (24 h) and the spaces with the most new members (7 days). */
export const trendingSchema = z.unknown().transform((v): Trending => {
  const b = body(v);
  const hashtags = rows(b, "hashtags", "tags", "topHashtags").map((t): TrendingTag => ({
    tag: (typeof t === "string" ? t : str(t, "tag", "hashtag", "name", "label") ?? "").replace(/^#/, ""),
    posts: num(t, "posts", "postCount", "count", "uses") ?? 0,
    title: str(t, "title", "headline", "topic"),
  }));
  const spaces = rows(b, "spaces", "growingSpaces", "topSpaces").map((s): TrendingSpace => ({
    id: str(s, "id", "spaceId", "space.id") ?? "",
    name: str(s, "name", "space.name") ?? "A space",
    newMembers: num(s, "newMembers", "joined", "joins", "newMemberCount", "count") ?? 0,
    members: num(s, "memberCount", "members", "totalMembers", "space.memberCount"),
  }));
  return { hashtags: hashtags.filter((t) => t.tag), spaces };
});

/** `GET /users/nearby`: paged, nearest first. */
export const nearbySchema = z.unknown().transform((v): Nearby => {
  const items = rows(v).map((m): NearbyMember => {
    const city = str(m, "city", "profile.city", "location.city");
    const km = num(m, "distanceKm");
    return {
      id: str(m, "id", "userId") ?? "",
      name: str(m, "displayName", "name", "profile.displayName", "handle") ?? "Member",
      avatarUrl: str(m, "avatarUrl", "profile.avatarUrl"),
      headline: str(m, "headline", "occupation", "jobTitle", "profile.headline", "industry", "profile.industry"),
      place: km !== undefined && km !== null ? `${km < 1 ? "<1" : Math.round(km)} km` : city,
      following: Boolean(bool(m, "isFollowing", "following", "followedByMe", "viewer.following")),
    };
  });
  return { items: items.filter((m) => m.id), total: num(v, "total") ?? items.length };
});

/** `GET /users/search`: for @mentions. */
export const userSearchSchema = z.unknown().transform((v) =>
  rows(v)
    .map((u) => ({
      id: str(u, "id") ?? "",
      name: str(u, "displayName", "name", "profile.displayName") ?? str(u, "handle") ?? "Member",
      handle: str(u, "handle", "profile.handle", "username"),
      avatarUrl: str(u, "avatarUrl", "profile.avatarUrl"),
    }))
    .filter((u) => u.id && u.handle),
);

/** The repost's own id, so it can be taken back. */
export const repostSchema = z.unknown().transform((v) => str(body(v), "id", "repostId", "repost.id") ?? null);
