import type { MembershipTier, Trend } from "@/types/common";

export interface NamedRef {
  id: string;
  name: string;
}

/** Spec §3.1 `spaces`. "Archived" in the UI maps to `is_active = false`. */
export interface Space {
  id: string;
  /** Human-readable id shown in Details, e.g. "SP-0148". */
  code: string;
  name: string;
  slug: string;
  description: string;
  category: NamedRef;
  minimumTier: MembershipTier;
  isActive: boolean;
  coverUrl: string;
  coverFileName: string;
  guidelines: string[];
  memberCount: number;
  moderatorCount: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
  createdBy: string;
}

export type ActiveFilter = "all" | "active" | "inactive";

export interface StatusCounts {
  all: number;
  active: number;
  inactive: number;
}

interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Chip counts for the current search (not the status chip itself). */
  counts: StatusCounts;
}

export type SpaceList = PagedResult<Space>;
export type MemberList = PagedResult<SpaceMember>;

export interface OverviewStat {
  id: "total" | "active" | "members" | "posts";
  label: string;
  value: number;
  trend: Trend;
}

export interface ActivityPoint {
  label: string;
  posts: number;
  replies: number;
}

export interface MostActiveSpace {
  id: string;
  name: string;
  coverUrl: string;
  memberCount: number;
  newPosts: number;
  lastActivityAt: string;
}

export interface RecentActivity {
  id: string;
  actorName: string;
  /** e.g. "created a new post in" */
  action: string;
  space: NamedRef;
  excerpt: string;
  at: string;
}

export interface CommunityOverview {
  stats: OverviewStat[];
  activity: ActivityPoint[];
  mostActive: MostActiveSpace[];
  recent: RecentActivity[];
}

export type MemberRole = "member" | "moderator";

export interface SpaceMember {
  id: string;
  name: string;
  /** Shown as "@aisha". */
  username: string;
  avatarUrl?: string;
  role: MemberRole;
  isActive: boolean;
  joinedAt: string;
  /** When they became a moderator (Moderators tab "Date Assigned"). */
  assignedAt?: string;
  lastActiveAt: string;
}

/** Someone who can be added to a space. */
export interface MemberCandidate {
  id: string;
  name: string;
  username: string;
}

export interface SpacePost {
  id: string;
  spaceId: string;
  author: PostAuthor;
  body: string;
  tag: string;
  imageUrl?: string;
  /** Photos added in the composer (data URLs in mock mode). */
  images?: string[];
  attachments?: PostAttachment[];
  createdAt: string;
  isPinned: boolean;
  likeCount: number;
  /** The signed-in admin has liked it. */
  likedByMe?: boolean;
  replyCount: number;
}

export interface PostAttachment {
  id: string;
  name: string;
  sizeKb: number;
  url: string;
}

export interface NewPostInput {
  body: string;
  images: string[];
  attachments: PostAttachment[];
}

export interface PostAuthor {
  id: string;
  name: string;
  role: MemberRole;
  avatarUrl?: string;
}

export interface PendingReply {
  id: string;
  author: PostAuthor;
  body: string;
  createdAt: string;
}

/** A member post held for moderator approval before it appears in the feed. */
export interface PendingPost {
  id: string;
  spaceId: string;
  author: PostAuthor;
  body: string;
  tag: string;
  imageUrl?: string;
  createdAt: string;
  /** Follow-up messages the author added to the same post. */
  thread: PendingReply[];
  /** The signed-in admin liked it while reviewing; carried over if it is approved. */
  likedByMe?: boolean;
}

export type ModerationDecision = "approve" | "reject";

export interface SpaceSidebar {
  pendingPosts: number;
  repliesToday: number;
  repliesChange: number;
  repliesSeries: number[];
  postsToday: number;
  postsChange: number;
  postsSeries: number[];
}

export interface SpaceInput {
  name: string;
  description: string;
  categoryId: string;
  guidelines?: string[];
  coverUrl?: string;
  coverFileName?: string;
}

export interface SpaceUpdate extends Partial<SpaceInput> {
  guidelines?: string[];
  isActive?: boolean;
}
