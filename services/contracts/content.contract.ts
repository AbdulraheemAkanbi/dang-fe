import { z } from "zod";
import type {
  ContentAccess,
  ContentInsights,
  ContentItem,
  ContentStats,
  ContentStatus,
  ContentType,
  MemberTier,
  Reply,
  ReplyAuthor,
  TierViews,
  TimeZoneMode,
} from "@/features/content/types";
import { isObj, num, rows, str } from "./moderation.contract";

/**
 * Response shapes for `/admin/content/*` and `/uploads`.
 *
 * Swagger documents the request bodies but none of the responses, so each one goes through a
 * tolerant normaliser that reads the likely field names and returns the Content screens' own
 * types. Tighten these once real payloads have been seen.
 */

const at = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((cur, k) => (isObj(cur) ? cur[k] : undefined), o);
const bool = (o: unknown, ...paths: string[]) => {
  for (const p of paths) {
    const v = at(o, p);
    if (typeof v === "boolean") return v;
  }
  return undefined;
};
const body = (v: unknown): Record<string, unknown> => (isObj(v) && isObj(v.data) ? v.data : isObj(v) ? v : {});
const lower = (v: string | undefined) => v?.toLowerCase().replace(/[\s-]+/g, "_");

/* ---------- Enums ---------- */

export const TYPE_CODE: Record<ContentType, "VIDEO" | "AUDIO" | "ARTICLE"> = { video: "VIDEO", audio: "AUDIO", read: "ARTICLE" };
const TYPE_OF: Record<string, ContentType> = { VIDEO: "video", AUDIO: "audio", ARTICLE: "read", READ: "read" };

export type AccessCode = "FREE" | "BABY" | "BOSS" | "LEADER" | "INNER_CIRCLE";
/** "Everyone" is every member, so FREE (the lowest tier) on the API. */
export const ACCESS_CODE: Record<ContentAccess, AccessCode> = { everyone: "FREE", boss: "BOSS", leader: "LEADER", inner: "INNER_CIRCLE" };
/** BABY has no tab of its own in the design; it reads as Everyone (every paying member). */
const ACCESS_OF: Record<string, ContentAccess> = { FREE: "everyone", BABY: "everyone", BOSS: "boss", LEADER: "leader", INNER_CIRCLE: "inner" };
export const accessOf = (v: string | undefined): ContentAccess => ACCESS_OF[(v ?? "").toUpperCase()] ?? "everyone";

/** The library's status pills: the API names drafts "drafts". */
export const STATUS_QUERY: Record<ContentStatus | "all", string> = { all: "all", published: "published", scheduled: "scheduled", draft: "drafts" };

function statusOf(v: string | undefined): ContentStatus {
  const l = lower(v);
  if (l === "published" || l === "live") return "published";
  if (l === "scheduled") return "scheduled";
  return "draft";
}

/** Zones the editor offers, by IANA name. */
export const ZONE_ID: Record<TimeZoneMode, string> = { local: "Africa/Lagos", wat: "Africa/Lagos", lagos: "Africa/Lagos", london: "Europe/London" };

function timezoneOf(v: unknown): TimeZoneMode {
  if ((str(v, "timeMode", "schedule.timeMode") ?? "").toUpperCase() === "LOCAL") return "local";
  const zone = str(v, "scheduleTimezone", "schedule.timezone", "timezone") ?? "";
  if (zone === "Europe/London") return "london";
  return "wat";
}

const UNIT: Record<ContentType, string> = { video: "watch", audio: "listen", read: "read" };

/** 480 → "8 min watch". */
export function durationLabel(seconds: number | undefined, type: ContentType): string {
  if (!seconds) return "";
  return `${Math.max(1, Math.round(seconds / 60))} min ${UNIT[type]}`;
}

/** "8 min watch" → 480. */
export function durationSeconds(label: string): number | undefined {
  const m = /(\d+(?:\.\d+)?)\s*(h|hr|hour|min|m)?/i.exec(label);
  if (!m) return undefined;
  const n = Number(m[1]);
  return Math.round(/^h/i.test(m[2] ?? "") ? n * 3600 : n * 60) || undefined;
}

/** 0.62 and 62 both mean 62%. */
const percent = (n: number | undefined) => (n === undefined ? 0 : n <= 1 && n > 0 ? Math.round(n * 100) : Math.round(n));

/* ---------- Pieces ---------- */

const TIERS: MemberTier[] = ["baby", "boss", "leader"];

function tierViewsOf(v: unknown): TierViews[] {
  const src = at(v, "openedByTier") ?? at(v, "tierViews") ?? at(v, "byTier") ?? at(v, "viewsByTier") ?? at(v, "audience.byTier");
  const list = Array.isArray(src)
    ? src.map((e) => ({ tier: (str(e, "tier", "key") ?? "").toLowerCase(), viewed: num(e, "viewed", "opened", "views", "count") ?? 0, total: num(e, "total", "members", "of") ?? 0 }))
    : isObj(src)
      ? Object.entries(src).map(([k, e]) => ({ tier: k.toLowerCase(), viewed: typeof e === "number" ? e : (num(e, "viewed", "opened", "views", "count") ?? 0), total: typeof e === "number" ? 0 : (num(e, "total", "members", "of") ?? 0) }))
      : [];
  return TIERS.map((tier) => list.find((x) => x.tier === tier) ?? { tier, viewed: 0, total: 0 }).map((x) => ({ tier: x.tier as MemberTier, viewed: x.viewed, total: x.total }));
}

export function toContent(raw: unknown): ContentItem {
  const v = isObj(raw) && isObj(raw.content) ? { ...raw, ...raw.content } : raw;
  const type = TYPE_OF[(str(v, "type") ?? "").toUpperCase()] ?? "read";
  const seconds = num(v, "durationSeconds", "duration", "audio.durationSeconds");
  const audioUrl = str(v, "audioUrl", "audio.url", "audioUpload.url", "media.url");
  const stats = at(v, "stats") ?? at(v, "numbers") ?? v;
  const now = new Date(0).toISOString();
  return {
    id: str(v, "id") ?? "",
    type,
    title: str(v, "title") ?? "Untitled",
    description: str(v, "description", "summary") ?? "",
    article: str(v, "body", "article") ?? "",
    coverUrl: str(v, "coverUrl", "cover.url", "coverUpload.url", "thumbnailUrl"),
    videoUrl: str(v, "videoUrl"),
    audio:
      type === "audio" && audioUrl
        ? { name: str(v, "audio.fileName", "audioUpload.fileName", "audioFileName") ?? "Audio", size: num(v, "audio.sizeBytes", "audioUpload.sizeBytes") ?? 0, url: audioUrl, durationSec: seconds ?? 0 }
        : undefined,
    durationLabel: str(v, "durationLabel") ?? durationLabel(seconds, type),
    access: accessOf(str(v, "access", "minTier")),
    group: str(v, "group") ?? "",
    series: str(v, "series"),
    status: statusOf(str(v, "status")),
    publishAt: str(v, "publishedAt", "scheduledFor", "publishAt", "goesLiveAt"),
    timezone: timezoneOf(v),
    pinned: bool(v, "pinned", "isPinned", "pinnedToHub", "pinToHub") ?? false,
    push: bool(v, "sendPush", "push") ?? true,
    newBadge: bool(v, "showNewBadge", "newBadge") ?? false,
    views: num(stats, "views", "viewCount") ?? 0,
    viewsLast24h: num(stats, "viewsLast24h", "views24h", "viewsToday") ?? 0,
    completion: percent(num(stats, "completion", "avgCompletion", "completionRate", "averageCompletion")),
    saved: num(stats, "saves", "saved", "saveCount") ?? 0,
    likes: num(stats, "likes", "likeCount") ?? 0,
    replies: num(stats, "replies", "replyCount") ?? 0,
    upgrades: num(stats, "upgrades", "upgradesAfter") ?? 0,
    tierViews: tierViewsOf(v),
    createdAt: str(v, "createdAt") ?? now,
    updatedAt: str(v, "updatedAt", "createdAt") ?? now,
  };
}

export const contentSchema = z.unknown().transform((v) => toContent(body(v)));

export const insightsSchema = z.unknown().transform((raw): ContentInsights => {
  const v = body(raw);
  return {
    viewsChange: num(v, "viewsChange", "changes.views", "stats.viewsChange", "views.change") ?? 0,
    likesChange: num(v, "likesChange", "changes.likes", "stats.likesChange", "likes.change") ?? 0,
    repliesChange: num(v, "repliesChange", "changes.replies", "stats.repliesChange", "replies.change") ?? 0,
    completionChange: num(v, "completionChange", "changes.completion", "stats.completionChange", "completion.change") ?? 0,
  };
});

/** `{ PUBLISHED: 3 }` or `[{ key, count }]` → a record keyed by `key(k)`. */
function countsOf(v: unknown, key: (k: string) => string): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (k: string | undefined, n: number | undefined) => {
    if (k !== undefined && n !== undefined) out[key(k)] = (out[key(k)] ?? 0) + n;
  };
  if (Array.isArray(v)) for (const e of v) add(str(e, "key", "value", "name", "label", "status", "type", "access", "group", "series"), num(e, "count", "total"));
  else if (isObj(v)) for (const [k, n] of Object.entries(v)) add(k, typeof n === "number" ? n : num(n, "count", "total"));
  return out;
}

function facet(v: unknown, ...names: string[]): unknown {
  for (const n of names) for (const p of [n, `counts.${n}`, `facets.${n}`, `meta.${n}`]) if (at(v, p) !== undefined && at(v, p) !== null) return at(v, p);
  return undefined;
}

export interface ContentPage {
  items: ContentItem[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  statusCounts: Record<ContentStatus | "all", number>;
  typeCounts: Record<ContentType | "all", number>;
  accessCounts: Record<ContentAccess, number>;
  groupCounts: Record<string, number>;
  seriesCounts: Record<string, number>;
  /** Engagement for the selected access tab, when the API sends it. */
  tier: Partial<{ pieces: number; members: number; avgCompletion: number; openedPerMember: number; upgrades: number }>;
}

export const contentListSchema = z.unknown().transform((v): ContentPage => {
  const items = rows(v, "content", "pieces").map(toContent);
  const totalItems = num(v, "total", "totalItems", "count", "meta.total") ?? items.length;
  const pageSize = num(v, "pageSize", "limit", "meta.pageSize") ?? Math.max(items.length, 1);
  const status = countsOf(facet(v, "tabCounts", "status", "statuses", "statusCounts", "pills"), (k) => (lower(k) === "drafts" ? "draft" : (lower(k) ?? k)));
  const types = countsOf(facet(v, "type", "types", "typeCounts"), (k) => TYPE_OF[k.toUpperCase()] ?? lower(k) ?? k);
  const access = countsOf(facet(v, "access", "accessCounts"), (k) => accessOf(k));
  const tier = at(v, "tier") ?? at(v, "engagement") ?? {};
  return {
    items,
    page: num(v, "page", "meta.page") ?? 1,
    pageSize,
    totalItems,
    totalPages: num(v, "totalPages", "meta.totalPages") ?? Math.max(1, Math.ceil(totalItems / pageSize)),
    statusCounts: {
      all: status.all ?? (status.published ?? 0) + (status.scheduled ?? 0) + (status.draft ?? 0),
      published: status.published ?? 0,
      scheduled: status.scheduled ?? 0,
      draft: status.draft ?? 0,
    },
    typeCounts: { all: types.all ?? totalItems, video: types.video ?? 0, audio: types.audio ?? 0, read: types.read ?? 0 },
    accessCounts: { everyone: access.everyone ?? 0, boss: access.boss ?? 0, leader: access.leader ?? 0, inner: access.inner ?? 0 },
    groupCounts: countsOf(facet(v, "group", "groups", "groupCounts"), (k) => k),
    seriesCounts: countsOf(facet(v, "series", "seriesCounts"), (k) => k),
    tier: {
      pieces: num(tier, "pieces", "count"),
      members: num(tier, "members", "reach"),
      avgCompletion: num(tier, "avgCompletion", "completion") === undefined ? undefined : percent(num(tier, "avgCompletion", "completion")),
      openedPerMember: num(tier, "openedPerMember", "piecesPerMember"),
      upgrades: num(tier, "upgrades"),
    },
  };
});

export const statsSchema = z.unknown().transform((raw): ContentStats => {
  const v = body(raw);
  return {
    published: num(v, "published", "publishedCount") ?? 0,
    publishedChange: num(v, "publishedChange", "published.change", "publishedThisMonth") ?? 0,
    scheduled: num(v, "scheduled", "scheduledCount") ?? 0,
    queuedThisWeek: num(v, "queuedThisWeek", "scheduledThisWeek", "scheduled.thisWeek") ?? 0,
    viewsThisMonth: num(v, "viewsThisMonth", "views") ?? 0,
    viewsChange: num(v, "viewsChange", "viewsThisMonth.change", "views.change") ?? 0,
    avgCompletion: percent(num(v, "avgCompletion", "averageCompletion", "completion")),
    repliesThisMonth: num(v, "repliesThisMonth", "replies") ?? 0,
    repliesChange: num(v, "repliesChange", "repliesThisMonth.change", "replies.change") ?? 0,
  };
});

/** `GET /admin/content/audience`: members each access option reaches. */
export const audienceSchema = z.unknown().transform((raw): Partial<Record<ContentAccess, number>> => {
  const v = body(raw);
  const list = rows(v, "options", "access");
  const counts = list.length ? countsOf(list.map((e) => ({ key: str(e, "access", "key", "value"), count: num(e, "members", "count", "reach") })), accessOf) : countsOf(at(v, "access") ?? v, accessOf);
  // FREE and BABY both read as "everyone"; FREE (every member) is the larger, so keep the max.
  const free = num(v, "FREE", "access.FREE");
  return { ...counts, ...(free !== undefined ? { everyone: free } : {}) };
});

/* ---------- Replies ---------- */

const DANG_ID = "dang";

function toAuthor(v: unknown, asDang: boolean): ReplyAuthor {
  if (asDang) return { id: DANG_ID, name: str(v, "displayName", "name") ?? "DANG", avatarUrl: str(v, "avatarUrl", "profile.avatarUrl") };
  return {
    id: str(v, "id", "userId") ?? "",
    name: str(v, "displayName", "name", "profile.displayName") ?? "A member",
    avatarUrl: str(v, "avatarUrl", "profile.avatarUrl"),
    tier: accessOf(str(v, "tier", "accessTier", "membership.tier")),
    warnings: num(v, "warnings", "strikes", "warningCount"),
  };
}

export function toReply(v: unknown, contentId: string): Reply {
  const authorRaw = at(v, "author") ?? at(v, "user");
  const asDang = bool(v, "asDang", "postedAsDang", "isDang", "author.isDang", "fromDang") ?? (str(authorRaw, "role") ?? "").toUpperCase() === "DANG";
  const reportCount = num(v, "reportCount", "reports.count", "flag.count");
  return {
    id: str(v, "id") ?? "",
    contentId: str(v, "contentId") ?? contentId,
    author: toAuthor(authorRaw, asDang),
    body: str(v, "body", "text", "content") ?? "",
    createdAt: str(v, "createdAt") ?? new Date(0).toISOString(),
    likes: num(v, "likes", "likeCount", "reactionCount") ?? 0,
    reported: bool(v, "reported", "flagged", "isReported") ?? (reportCount ?? 0) > 0,
    reportReason: str(v, "reportReason", "flag.reason", "reports.reason", "topReportReason"),
    reportCount,
    pinned: bool(v, "pinned", "isPinned") ?? false,
    imageUrl: str(v, "imageUrl", "media.0.url"),
    caseId: str(v, "caseId", "moderationCaseId", "flag.caseId", "report.caseId"),
    responses: rows(v, "responses", "replies", "children").map((c) => toReply(c, contentId)),
  };
}

export interface ReplyListPage {
  items: Reply[];
  total: number;
  flagged: Reply[];
  reported: number;
  byTier: Record<ContentAccess, number>;
}

export const replyListSchema = (contentId: string) =>
  z.unknown().transform((v): ReplyListPage => {
    const items = rows(v, "replies").map((r) => toReply(r, contentId));
    const flaggedRaw = rows(v, "flagged", "reported", "flags", "reportFlags");
    const flagged = flaggedRaw.length ? flaggedRaw.map((r) => toReply(isObj(r) && isObj(r.reply) ? r.reply : r, contentId)) : items.filter((r) => r.reported);
    const tiers = countsOf(facet(v, "byTier", "repliersByTier", "tiers"), accessOf);
    return {
      items,
      total: num(v, "total", "totalItems", "count", "meta.total") ?? items.length,
      flagged,
      reported: num(v, "reportedCount", "flaggedCount") ?? flagged.length,
      byTier: { everyone: tiers.everyone ?? 0, boss: tiers.boss ?? 0, leader: tiers.leader ?? 0, inner: tiers.inner ?? 0 },
    };
  });

export const replySchema = (contentId: string) => z.unknown().transform((v) => toReply(body(v), contentId));

/* ---------- Uploads ---------- */

export interface UploadTicket {
  id: string;
  url: string;
  method: string;
  headers: Record<string, string>;
}

export const uploadTicketSchema = z.unknown().transform((raw): UploadTicket => {
  const v = body(raw);
  const headers = at(v, "headers") ?? at(v, "requiredHeaders") ?? {};
  return {
    id: str(v, "id", "uploadId", "upload.id") ?? "",
    url: str(v, "uploadUrl", "url", "putUrl", "presignedUrl", "upload.url") ?? "",
    method: str(v, "method") ?? "PUT",
    headers: isObj(headers) ? Object.fromEntries(Object.entries(headers).map(([k, x]) => [k, String(x)])) : {},
  };
});
