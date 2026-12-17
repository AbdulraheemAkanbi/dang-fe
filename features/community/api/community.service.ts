import { spacesService } from "@/services/spaces.service";
import { toAdminSpace, toCommunityOverview, toSpace } from "./space-mapper";
import { toAdminSpaceMember, toSpaceMember } from "./member-mapper";
import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { adminSpacesService } from "@/services/admin-spaces.service";
import { isLocalFile, uploadsService } from "@/services/uploads.service";
import {
  ADMIN_AUTHOR,
  memberStore,
  pendingStore,
  postStore,
  spaceStore,
} from "../data/mock";
import { SPACE_CATEGORIES } from "../data/options";
import type { MemberFilters } from "../schemas/member-filters.schema";
import type { SpaceFilters } from "../schemas/space-filters.schema";
import type { Paginated } from "@/types/common";
import type {
  CommunityOverview,
  MemberCandidate,
  MemberList,
  MemberRole,
  ModerationDecision,
  PendingPost,
  Space,
  SpaceInput,
  SpaceList,
  SpacePost,
  SpaceSidebar,
  SpaceUpdate,
  StatusCounts,
  NewPostInput,
  SpaceMember,
} from "../type";

const delay = (ms = 400): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

function findSpace(id: string): Space {
  const space = spaceStore.find((s) => s.id === id);
  if (!space) throw new ApiError(404, "Space not found");
  return space;
}

function paginate<T>(all: T[], pageNo: number, pageSize: number): Paginated<T> {
  const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
  const current = Math.min(pageNo, totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: all.slice(start, start + pageSize),
    page: current,
    pageSize,
    totalItems: all.length,
    totalPages,
  };
}

/** Chip counts are computed from the data (search applied, status chip not), so they always add up. */
function countByStatus<T>(
  rows: T[],
  isActive: (row: T) => boolean,
): StatusCounts {
  const active = rows.filter(isActive).length;
  return { all: rows.length, active, inactive: rows.length - active };
}

const matchesStatus = (
  status: "all" | "active" | "inactive",
  isActive: boolean,
): boolean => status === "all" || isActive === (status === "active");

/** The API's maximum page size for GET /spaces/{id}/members. */
const MEMBER_PAGE_LIMIT = 100;
/** Safety cap: stops a bad cursor from looping forever (20 × 100 = 2,000 members). */
const MEMBER_MAX_PAGES = 20;

/** Loads every member of one role (following nextCursor). Role and search are server-side. */
async function fetchAllMembers(
  spaceId: string,
  role: MemberRole,
  search: string,
): Promise<SpaceMember[]> {
  const q = search.trim().replace(/^@/, "") || undefined;
  const all: SpaceMember[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MEMBER_MAX_PAGES; i++) {
    const page = await spacesService.getSpaceMembers(spaceId, {
      role: role === "moderator" ? "MODERATOR" : "MEMBER",
      q,
      limit: MEMBER_PAGE_LIMIT,
      cursor,
    });
    all.push(...page.items.map(toSpaceMember));
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return all;
}

/** Applies the status chip and page numbers to members that are already loaded. */
export function pageMembers(
  all: SpaceMember[],
  filters: MemberFilters,
): MemberList {
  const matches = all.filter((m) => matchesStatus(filters.status, m.isActive));
  return {
    ...paginate(matches, filters.page, filters.pageSize),
    counts: countByStatus(all, (m) => m.isActive),
  };
}

/** Percent change from yesterday to today. 0 when yesterday was 0 (nothing to compare with). */
const percentChange = (today: number, yesterday: number): number =>
  yesterday === 0
    ? 0
    : Math.round(((today - yesterday) / yesterday) * 1000) / 10;

/** Uploads a cover picked in the browser (a data: URL) and sets it on the space. */
async function applyCover(
  spaceId: string,
  localUrl: string,
  done: string,
): Promise<void> {
  try {
    const uploadId = await uploadsService.uploadFromUrl(
      localUrl,
      "SPACE_COVER",
    );
    await adminSpacesService.setCover(spaceId, { uploadId });
  } catch (e) {
    throw new ApiError(
      0,
      `${done}, but the cover couldn’t be uploaded${e instanceof Error && e.message ? `: ${e.message}` : "."}`,
    );
  }
}

export const communityService = {
  async getOverview(): Promise<CommunityOverview> {
    return toCommunityOverview(await adminSpacesService.getStats());
  },

  async listSpaces(filters: SpaceFilters): Promise<SpaceList> {
    // The API takes the category by name, and calls the UI's "inactive" spaces "archived".
    const category = filters.category
      ? (SPACE_CATEGORIES.find((c) => c.id === filters.category)?.name ??
        filters.category)
      : undefined;
    const page = await adminSpacesService.listSpaces({
      page: filters.page,
      pageSize: filters.pageSize,
      q: filters.search.trim() || undefined,
      status: filters.status === "inactive" ? "archived" : filters.status,
      category,
    });
    const c = page.statusCounts;
    return {
      items: page.items.map((s) => toAdminSpace(s)),
      page: page.page,
      pageSize: page.pageSize,
      totalItems: page.total,
      totalPages: page.totalPages,
      counts: {
        all: c?.all ?? page.total,
        active: c?.active ?? 0,
        inactive: c?.archived ?? 0,
      },
    };
  },

  async getSpace(id: string): Promise<Space> {
    return toSpace(await spacesService.getSpace(id));
  },

  async createSpace(input: SpaceInput): Promise<Space> {
    const category =
      SPACE_CATEGORIES.find((c) => c.id === input.categoryId)?.name ??
      input.categoryId;
    const created = await spacesService.createSpace({
      name: input.name,
      description: input.description,
      category,
      guidelines: input.guidelines?.join("\n"),
      type: "CHANNEL",
      minTier: "FREE",
      isPrivate: false,
    });
    if (isLocalFile(input.coverUrl))
      await applyCover(created.id, input.coverUrl, "The space was created");
    return toSpace(created);
  },

  async updateSpace(id: string, update: SpaceUpdate): Promise<Space> {
    // Archive and Restore send only `isActive`; they have their own endpoints.
    const { isActive, ...fields } = update;
    if (
      isActive !== undefined &&
      Object.values(fields).every((v) => v === undefined)
    ) {
      if (isActive) await adminSpacesService.restore(id);
      else await adminSpacesService.archive(id);
      const s = await adminSpacesService.getSpace(id);
      return toAdminSpace(s, s.createdBy?.profile?.displayName ?? "");
    }
    const category = update.categoryId
      ? (SPACE_CATEGORIES.find((c) => c.id === update.categoryId)?.name ??
        update.categoryId)
      : undefined;
    const updated = await spacesService.updateSpace(id, {
      name: update.name,
      description: update.description,
      category,
      guidelines: update.guidelines?.join("\n"),
    });
    if (isLocalFile(update.coverUrl))
      await applyCover(id, update.coverUrl, "Your changes were saved");
    return toSpace(updated);
  },

  async deleteSpace(id: string): Promise<void> {
    // The dialog only enables Delete once the admin has typed the exact name, so the API gets that same name.
    const space = await adminSpacesService.getSpace(id);
    await adminSpacesService.deleteSpace(id, { confirmName: space.name });
  },

  /** Every member of one role, matching the search. Paging and status are applied later by `pageMembers`. */
  listAllMembers(
    spaceId: string,
    role: MemberRole,
    search: string,
  ): Promise<SpaceMember[]> {
    return fetchAllMembers(spaceId, role, search);
  },

  async listMembers(
    spaceId: string,
    filters: MemberFilters,
  ): Promise<MemberList> {
    const page = await adminSpacesService.getMembers(spaceId, {
      page: filters.page,
      pageSize: filters.pageSize,
      q: filters.search.trim().replace(/^@/, "") || undefined,
      role: filters.role === "moderator" ? "moderators" : "members",
      status: filters.status,
    });
    return {
      items: page.items.map(toAdminSpaceMember),
      page: page.page,
      pageSize: page.pageSize,
      totalItems: page.total,
      totalPages: page.totalPages,
      counts: {
        all: page.counts?.all ?? page.total,
        active: page.counts?.active ?? 0,
        inactive: page.counts?.inactive ?? 0,
      },
    };
  },

  async listCandidates(
    spaceId: string,
    search: string,
    role: MemberRole = "member",
  ): Promise<MemberCandidate[]> {
    // "members": people not in the space yet. "moderators": people who are not moderators yet.
    const page = await adminSpacesService.getCandidates(spaceId, {
      q: search.trim().replace(/^@/, "") || undefined,
      role: role === "moderator" ? "moderators" : "members",
      pageSize: 20,
    });
    return page.items.map((c) => ({
      id: c.userId,
      name: c.displayName ?? "Unnamed member",
      username: c.handle ? `@${c.handle}` : "",
    }));
  },

  async addMembers(
    spaceId: string,
    userIds: string[],
    role: MemberRole,
  ): Promise<void> {
    // One call adds up to 100 people; split longer lists.
    for (let i = 0; i < userIds.length; i += 100) {
      await adminSpacesService.addMembers(spaceId, {
        userIds: userIds.slice(i, i + 100),
        role: role === "moderator" ? "MODERATOR" : "MEMBER",
      });
    }
  },

  async removeMember(spaceId: string, memberId: string): Promise<void> {
    // `memberId` is the user's id: the Members tab lists people by `userId`.
    await adminSpacesService.removeMember(spaceId, memberId);
  },

  async setMemberRole(
    spaceId: string,
    memberId: string,
    role: MemberRole,
  ): Promise<void> {
    // `memberId` is the user's id: the Members tab lists people by `userId`.
    await adminSpacesService.setRole(spaceId, memberId, {
      role: role === "moderator" ? "MODERATOR" : "MEMBER",
    });
  },

  async listPosts(spaceId: string): Promise<SpacePost[]> {
    if (!isMockMode) return apiRequest<SpacePost[]>(`/spaces/${spaceId}/posts`);
    await delay(300);
    return [...(postStore.get(spaceId) ?? [])].sort(
      (a, b) =>
        Number(b.isPinned) - Number(a.isPinned) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  },

  async createPost(spaceId: string, input: NewPostInput): Promise<SpacePost> {
    const body = input.body.trim();
    if (body.length > 2000)
      throw new ApiError(400, "Posts can be up to 2000 characters.");
    // The endpoint takes text only; refusing is better than posting without the photos.
    if (input.images.length > 0 || input.attachments.length > 0)
      throw new ApiError(
        400,
        "The API only accepts text posts for now. Remove the photos and files.",
      );
    await adminSpacesService.postAsDang(spaceId, { body });
    // The response has no documented shape, so this stands in until the feed refetches.
    return {
      id: createId(),
      spaceId,
      author: ADMIN_AUTHOR,
      body,
      tag: "",
      createdAt: new Date().toISOString(),
      isPinned: false,
      likeCount: 0,
      replyCount: 0,
    };
  },

  async setPostPinned(
    spaceId: string,
    postId: string,
    isPinned: boolean,
  ): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${spaceId}/posts/${postId}`, {
        method: "PATCH",
        body: { is_pinned: isPinned },
      });
    await delay(250);
    const post = (postStore.get(spaceId) ?? []).find((p) => p.id === postId);
    if (!post) throw new ApiError(404, "Post not found");
    post.isPinned = isPinned;
  },

  /** People who can be @mentioned in a space (its members), plus tags already used there. */
  async composerSuggestions(
    spaceId: string,
  ): Promise<{ people: SpaceMember[]; tags: string[] }> {
    if (!isMockMode)
      return apiRequest(`/spaces/${spaceId}/composer-suggestions`);
    await delay(150);
    const space = findSpace(spaceId);
    const used = (postStore.get(spaceId) ?? []).flatMap((p) => [
      p.tag,
      ...(p.body.match(/#\w+/g) ?? []),
    ]);
    const base = [
      `#${space.category.name.replace(/\W+/g, "")}`,
      "#Wins",
      "#AskTheCommunity",
      "#Resources",
      "#Events",
      "#Introductions",
    ];
    return {
      people: (memberStore.get(spaceId) ?? []).filter((m) => m.isActive),
      tags: [...new Set([...base, ...used])].filter((t) => /^#\w+$/.test(t)),
    };
  },

  /** Like or unlike a feed post as the signed-in admin. */
  async togglePostLike(spaceId: string, postId: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${spaceId}/posts/${postId}/like`, {
        method: "POST",
      });
    await delay(200);
    const post = (postStore.get(spaceId) ?? []).find((p) => p.id === postId);
    if (!post) throw new ApiError(404, "Post not found");
    post.likedByMe = !post.likedByMe;
    post.likeCount = Math.max(0, post.likeCount + (post.likedByMe ? 1 : -1));
  },

  /** Like a post still waiting for approval; members only see it once approved. */
  async togglePendingLike(spaceId: string, postId: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(
        `/spaces/${spaceId}/posts/pending/${postId}/like`,
        { method: "POST" },
      );
    await delay(200);
    const post = (pendingStore.get(spaceId) ?? []).find((p) => p.id === postId);
    if (!post) throw new ApiError(404, "Post not found");
    post.likedByMe = !post.likedByMe;
  },

  async getSidebar(spaceId: string): Promise<SpaceSidebar> {
    const a = await adminSpacesService.getSpace(spaceId);
    const postsToday = a.activity?.postsToday ?? 0;
    const postsYesterday = a.activity?.postsYesterday ?? 0;
    const repliesToday = a.activity?.repliesToday ?? 0;
    const repliesYesterday = a.activity?.repliesYesterday ?? 0;
    return {
      pendingPosts: a.pendingPosts ?? 0,
      repliesToday,
      repliesChange: percentChange(repliesToday, repliesYesterday),
      // The API sends today and yesterday only, so the sparkline has two points.
      repliesSeries: [repliesYesterday, repliesToday],
      postsToday,
      postsChange: percentChange(postsToday, postsYesterday),
      postsSeries: [postsYesterday, postsToday],
    };
  },

  async listPendingPosts(
    spaceId: string,
    search: string,
  ): Promise<PendingPost[]> {
    if (!isMockMode)
      return apiRequest<PendingPost[]>(
        `/spaces/${spaceId}/posts/pending?search=${encodeURIComponent(search)}`,
      );
    await delay(300);
    findSpace(spaceId);
    const q = search.trim().toLowerCase();
    return (pendingStore.get(spaceId) ?? []).filter(
      (p) =>
        !q ||
        p.author.name.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.thread.some((r) => r.body.toLowerCase().includes(q)),
    );
  },

  async moderatePost(
    spaceId: string,
    postId: string,
    decision: ModerationDecision,
    /** Optional note shown to the author when a post is rejected. */
    reason?: string,
  ): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${spaceId}/posts/${postId}/moderation`, {
        method: "POST",
        body: { decision, reason },
      });
    await delay(400);
    const space = findSpace(spaceId);
    const queue = pendingStore.get(spaceId) ?? [];
    const post = queue.find((p) => p.id === postId);
    if (!post) throw new ApiError(404, "Post not found");
    pendingStore.set(
      spaceId,
      queue.filter((p) => p.id !== postId),
    );
    if (decision === "approve") {
      const approved: SpacePost = {
        id: post.id,
        spaceId,
        author: post.author,
        body: [post.body, ...post.thread.map((r) => r.body)].join("\n\n"),
        tag: post.tag,
        imageUrl: post.imageUrl,
        createdAt: new Date().toISOString(),
        isPinned: false,
        likeCount: post.likedByMe ? 1 : 0,
        likedByMe: post.likedByMe,
        replyCount: 0,
      };
      postStore.set(spaceId, [approved, ...(postStore.get(spaceId) ?? [])]);
      space.postCount += 1;
    }
  },
};
