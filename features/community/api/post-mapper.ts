import type { ApiSpacePost } from "@/services/contracts/space-posts.contract";
import type { PendingPost, PostAuthor, SpacePost } from "../type";

const EPOCH = new Date(0).toISOString();

function toAuthor(p: ApiSpacePost): PostAuthor {
  if (p.postedAsTeam) return { id: "dang", name: "DANG", role: "moderator" };
  if (p.isAnonymous || !p.author)
    return { id: "anonymous", name: "Anonymous Sister", role: "member" };
  return {
    id: p.author.id,
    name: p.author.displayName ?? p.author.handle ?? "Member",
    role: "member",
    avatarUrl: p.author.avatarUrl ?? undefined,
  };
}

const tagOf = (p: ApiSpacePost, fallback: string) =>
  p.hashtags?.[0] ? `#${p.hashtags[0]}` : fallback;

/** A post of GET /posts/space/{spaceId} as the space feed's SpacePost. */
export function toSpacePost(
  p: ApiSpacePost,
  spaceId: string,
  categoryName = "",
): SpacePost {
  return {
    id: p.id,
    spaceId: p.spaceId ?? spaceId,
    author: toAuthor(p),
    body: p.body ?? "",
    tag: tagOf(p, categoryName ? `#${categoryName}` : ""),
    images: p.mediaUrls?.length ? p.mediaUrls : undefined,
    createdAt: p.publishedAt ?? p.createdAt ?? EPOCH,
    isPinned: Boolean(p.isPinned),
    likeCount: p.reactionCount ?? 0,
    likedByMe: Boolean(p.likedByMe),
    replyCount: p.replyCount ?? 0,
  };
}

/** A post of GET /posts/space/{spaceId}/pending as the moderation queue's PendingPost. The API has no thread for these, so it is empty. */
export function toPendingPost(p: ApiSpacePost, spaceId: string): PendingPost {
  return {
    id: p.id,
    spaceId: p.spaceId ?? spaceId,
    author: toAuthor(p),
    body: p.body ?? "",
    tag: tagOf(p, ""),
    imageUrl: p.mediaUrls?.[0],
    createdAt: p.submittedAt ?? p.createdAt ?? EPOCH,
    thread: [],
    likedByMe: Boolean(p.likedByMe),
  };
}
