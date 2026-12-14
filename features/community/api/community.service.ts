import { spacesService } from "@/services/spaces.service";
import { toSpace } from "./space-mapper";
import { toSpaceMember } from "./member-mapper";
import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import type { Paginated } from "@/types/common";
import {
  ADMIN_AUTHOR,
  candidateStore,
  memberStore,
  overviewMock,
  pendingStore,
  postStore,
  spaceStore,
} from "../data/mock";
import { SPACE_CATEGORIES } from "../data/options";
import type { MemberFilters } from "../schemas/member-filters.schema";
import type { SpaceFilters } from "../schemas/space-filters.schema";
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

function syncCounts(space: Space): void {
  const members = memberStore.get(space.id) ?? [];
  space.memberCount = members.length;
  space.moderatorCount = members.filter((m) => m.role === "moderator").length;
  space.updatedAt = new Date().toISOString();
}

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

export const communityService = {
  async getOverview(): Promise<CommunityOverview> {
    if (!isMockMode) return apiRequest<CommunityOverview>("/spaces/overview");
    await delay();
    return overviewMock;
  },

  async listSpaces(filters: SpaceFilters): Promise<SpaceList> {
    // The API returns a plain array and only filters by category,
    // so search, status and paging happen here.
    const all = (await spacesService.getSpaces()).map(toSpace);
    const q = filters.search.toLowerCase();
    const base = all.filter(
      (s) =>
        (!q || s.name.toLowerCase().includes(q)) &&
        (!filters.category || s.category.id === filters.category),
    );
    const matches = base.filter((s) =>
      matchesStatus(filters.status, s.isActive),
    );
    return {
      ...paginate(matches, filters.page, filters.pageSize),
      counts: countByStatus(base, (s) => s.isActive),
    };
  },

  async getSpace(id: string): Promise<Space> {
    return toSpace(await spacesService.getSpace(id));
  },

  async createSpace(input: SpaceInput): Promise<Space> {
    const category =
      SPACE_CATEGORIES.find((c) => c.id === input.categoryId)?.name ??
      input.categoryId;
    return toSpace(
      await spacesService.createSpace({
        name: input.name,
        description: input.description,
        category,
        guidelines: input.guidelines?.join("\n"),
        type: "CHANNEL",
        minTier: "FREE",
        isPrivate: false,
      }),
    );
  },

  async updateSpace(id: string, update: SpaceUpdate): Promise<Space> {
    const category = update.categoryId
      ? (SPACE_CATEGORIES.find((c) => c.id === update.categoryId)?.name ??
        update.categoryId)
      : undefined;
    return toSpace(
      await spacesService.updateSpace(id, {
        name: update.name,
        description: update.description,
        category,
        guidelines: update.guidelines?.join("\n"),
      }),
    );
  },

  async deleteSpace(id: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${id}`, { method: "DELETE" });
    await delay(450);
    const index = spaceStore.findIndex((s) => s.id === id);
    if (index === -1) throw new ApiError(404, "Space not found");
    spaceStore.splice(index, 1);
    memberStore.delete(id);
    postStore.delete(id);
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
    return pageMembers(
      await fetchAllMembers(spaceId, filters.role, filters.search),
      filters,
    );
  },

  async listCandidates(
    spaceId: string,
    search: string,
  ): Promise<MemberCandidate[]> {
    if (!isMockMode)
      return apiRequest<MemberCandidate[]>(`/spaces/${spaceId}/candidates`, {
        query: { search },
      });
    await delay(200);
    const q = search.toLowerCase();
    return candidateStore.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q),
    );
  },

  async addMembers(
    spaceId: string,
    userIds: string[],
    role: MemberRole,
  ): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${spaceId}/members`, {
        method: "POST",
        body: { userIds, role },
      });
    await delay(500);
    const space = findSpace(spaceId);
    const members = memberStore.get(spaceId) ?? [];
    const now = new Date().toISOString();
    for (const id of userIds) {
      const candidate = candidateStore.find((c) => c.id === id);
      if (!candidate) continue;
      members.unshift({
        id: createId(),
        name: candidate.name,
        username: candidate.username,
        role,
        isActive: true,
        joinedAt: now,
        ...(role === "moderator" ? { assignedAt: now } : {}),
        lastActiveAt: now,
      });
    }
    memberStore.set(spaceId, members);
    syncCounts(space);
  },

  async removeMember(spaceId: string, memberId: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${spaceId}/members/${memberId}`, {
        method: "DELETE",
      });
    await delay(350);
    const space = findSpace(spaceId);
    memberStore.set(
      spaceId,
      (memberStore.get(spaceId) ?? []).filter((m) => m.id !== memberId),
    );
    syncCounts(space);
  },

  async setMemberRole(
    spaceId: string,
    memberId: string,
    role: MemberRole,
  ): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/spaces/${spaceId}/members/${memberId}`, {
        method: "PATCH",
        body: { role },
      });
    await delay(350);
    const space = findSpace(spaceId);
    const member = (memberStore.get(spaceId) ?? []).find(
      (m) => m.id === memberId,
    );
    if (!member) throw new ApiError(404, "Member not found");
    member.role = role;
    if (role === "moderator") member.assignedAt = new Date().toISOString();
    else delete member.assignedAt;
    syncCounts(space);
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
    if (!isMockMode)
      return apiRequest<SpacePost>(`/spaces/${spaceId}/posts`, {
        method: "POST",
        body: input,
      });
    await delay(400);
    const space = findSpace(spaceId);
    const post: SpacePost = {
      id: createId(),
      spaceId,
      author: ADMIN_AUTHOR,
      body: input.body.trim(),
      images: input.images,
      attachments: input.attachments,
      tag: `#${space.category.name}`,
      createdAt: new Date().toISOString(),
      isPinned: false,
      likeCount: 0,
      replyCount: 0,
    };
    postStore.set(spaceId, [post, ...(postStore.get(spaceId) ?? [])]);
    space.postCount += 1;
    return post;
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
    if (!isMockMode)
      return apiRequest<SpaceSidebar>(`/spaces/${spaceId}/summary`);
    await delay(250);
    findSpace(spaceId);
    return {
      pendingPosts: (pendingStore.get(spaceId) ?? []).length,
      repliesToday: 34,
      repliesChange: 18.2,
      repliesSeries: [4, 6, 5, 7, 6, 8, 7, 10],
      postsToday: 12,
      postsChange: 18.2,
      postsSeries: [3, 4, 4, 5, 4, 6, 6, 8],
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
