import type { Paginated } from "@/types/common";

export type ContentType = "video" | "audio" | "read";
export type ContentAccess = "everyone" | "baby" | "boss" | "leader";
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
  tier: Exclude<ContentAccess, "everyone">;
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
  replies: number;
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
  timezone: TimeZoneMode;
  pinned: boolean;
  push: boolean;
  newBadge: boolean;
}

export type PublishMode = { when: "now" } | { when: "schedule"; at: string };

export interface ContentFilters {
  status: ContentStatus | "all";
  type: ContentType | "all";
  access: ContentAccess | "all";
  search: string;
  page: number;
  pageSize: number;
}

export interface ContentList extends Paginated<ContentItem> {
  statusCounts: Record<ContentStatus | "all", number>;
  typeCounts: Record<ContentType | "all", number>;
  accessCounts: Record<ContentAccess, number>;
}

export interface ContentStats {
  published: number;
  publishedChange: number;
  scheduled: number;
  queuedThisWeek: number;
  viewsThisMonth: number;
  viewsChange: number;
  avgCompletion: number;
  completionChange: number;
}
