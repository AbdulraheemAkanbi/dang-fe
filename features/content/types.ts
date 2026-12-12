import type { Paginated } from "@/types/common";

export type ContentType = "video" | "audio" | "read";
/** Who can open a piece: everyone with a membership, a paid tier, or the Inner Circle. */
export type ContentAccess = "everyone" | "boss" | "leader" | "inner";
/** Membership plans counted in "Who watched it". */
export type MemberTier = "baby" | "boss" | "leader";
export type ContentStatus = "published" | "scheduled" | "draft";
/** How a scheduled time is interpreted. */
export type TimeZoneMode = "local" | "wat" | "lagos" | "london";

export interface AudioFile {
  name: string;
  size: number;
  /** Object URL in mock mode, CDN URL from the API. */
  url: string;
  durationSec: number;
}

export interface TierViews {
  tier: MemberTier;
  viewed: number;
  total: number;
}

export interface ContentItem {
  id: string;
  type: ContentType;
  title: string;
  /** HTML. Video/audio blurb. */
  description: string;
  /** HTML. Read articles only. */
  article: string;
  coverUrl?: string;
  videoUrl?: string;
  audio?: AudioFile;
  /** Card pill, e.g. "8 min watch". */
  durationLabel: string;
  access: ContentAccess;
  /** Topic group, e.g. Business, Wellness. */
  group: string;
  /** Optional series the piece belongs to. */
  series?: string;
  status: ContentStatus;
  /** Publish time (published) or the scheduled time. */
  publishAt?: string;
  timezone: TimeZoneMode;
  pinned: boolean;
  push: boolean;
  newBadge: boolean;
  views: number;
  viewsLast24h: number;
  /** 0–100 */
  completion: number;
  saved: number;
  likes: number;
  replies: number;
  /** Members who upgraded after opening this piece. */
  upgrades: number;
  tierViews: TierViews[];
  createdAt: string;
  updatedAt: string;
}

export interface ContentInput {
  type: ContentType;
  title: string;
  description: string;
  article: string;
  coverUrl?: string;
  videoUrl?: string;
  audio?: AudioFile;
  durationLabel: string;
  access: ContentAccess;
  group: string;
  series?: string;
  timezone: TimeZoneMode;
  pinned: boolean;
  push: boolean;
  newBadge: boolean;
}

export type PublishMode = { when: "now" } | { when: "schedule"; at: string; timezone?: TimeZoneMode };

export interface ContentFilters {
  status: ContentStatus | "all";
  type: ContentType | "all";
  /** Library tier tab. */
  access: ContentAccess;
  group: string;
  series: string;
  search: string;
  page: number;
  pageSize: number;
}

export interface ContentList extends Paginated<ContentItem> {
  statusCounts: Record<ContentStatus | "all", number>;
  typeCounts: Record<ContentType | "all", number>;
  accessCounts: Record<ContentAccess, number>;
  groupCounts: Record<string, number>;
  seriesCounts: Record<string, number>;
  /** Engagement for the selected tier (published pieces only). */
  tier: TierSummary;
}

export interface TierSummary {
  pieces: number;
  members: number;
  avgCompletion: number;
  openedPerMember: number;
  upgrades: number;
}

/* ---------- Feed ---------- */

export interface ReplyAuthor {
  /** Members-store id, or "dang" for the founder account. */
  id: string;
  name: string;
  avatarUrl?: string;
  /** Which tier she is replying from. Not set for DANG. */
  tier?: ContentAccess;
  /** Warnings she already has (moderation), so Remove can say what one more means. */
  warnings?: number;
}

export interface Reply {
  id: string;
  contentId: string;
  author: ReplyAuthor;
  body: string;
  createdAt: string;
  likes: number;
  /** Reported by members and not yet looked at. */
  reported: boolean;
  reportReason?: string;
  /** How many members reported it. */
  reportCount?: number;
  /** Pinned to the top of the replies. */
  pinned?: boolean;
  /** Object URL in mock mode. */
  imageUrl?: string;
  /** The moderation case the reports opened, when the API links one ("Keep it up" dismisses it). */
  caseId?: string;
  /** Answers under this one, from DANG or other members. */
  responses: Reply[];
}

export type ReplySort = "newest" | "oldest" | "liked";

export interface ReplyPage {
  items: Reply[];
  total: number;
  /** Reported replies on this post. */
  reported: number;
  /** All reported replies, for "Needs a look". */
  flagged: Reply[];
  /** Replies per tier, for "Who is replying". */
  byTier: Record<ContentAccess, number>;
}

/** Month-on-month change for one piece. */
export interface ContentInsights {
  viewsChange: number;
  likesChange: number;
  repliesChange: number;
  completionChange: number;
}

/** A report reason id from Settings › Safety (the API also takes its original codes). */
export type RemoveReason = string;

export interface ContentStats {
  published: number;
  publishedChange: number;
  scheduled: number;
  queuedThisWeek: number;
  viewsThisMonth: number;
  viewsChange: number;
  /** Across published pieces; the performance drawer compares against it. */
  avgCompletion: number;
  repliesThisMonth: number;
  repliesChange: number;
}
