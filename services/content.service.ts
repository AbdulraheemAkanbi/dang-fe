import type {
  ContentAccess,
  ContentFilters,
  ContentInput,
  ContentInsights,
  ContentItem,
  ContentList,
  ContentStats,
  PublishMode,
  RemoveReason,
  Reply,
  ReplyPage,
  ReplySort,
  TimeZoneMode,
} from "@/features/content/types";
import { ApiError } from "./core/api-error";
import { http } from "./core/http-client";
import {
  ACCESS_CODE,
  audienceSchema,
  contentListSchema,
  contentSchema,
  durationSeconds,
  insightsSchema,
  replyListSchema,
  replySchema,
  STATUS_QUERY,
  statsSchema,
  TYPE_CODE,
  ZONE_ID,
} from "./contracts/content.contract";
import { num } from "./contracts/moderation.contract";
import { z } from "zod";
import { isLocalFile, uploadsService } from "./uploads.service";

/**
 * `/admin/content/*`: the founder's pieces for Dang Hub and their replies. Methods keep the
 * shapes the Content screens already use.
 */

const enc = encodeURIComponent;

/** Wall-clock date and time of an instant in Lagos ("each member's local time" is picked as WAT). */
function lagosWallClock(iso: string): { localDate: string; localTime: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value])
  );
  return { localDate: `${parts.year}-${parts.month}-${parts.day}`, localTime: `${parts.hour}:${parts.minute}` };
}

function scheduleBody(at: string, timezone: TimeZoneMode = "wat") {
  if (timezone === "local") return { timeMode: "LOCAL", ...lagosWallClock(at), scheduleTimezone: ZONE_ID.local };
  return { timeMode: "FIXED", scheduledFor: at, scheduleTimezone: ZONE_ID[timezone] };
}

/** Uploads a cover or audio still in the browser; returns the confirmed upload id (or nothing to send). */
async function uploadsFor(input: ContentInput) {
  const coverUploadId = isLocalFile(input.coverUrl) ? await uploadsService.uploadFromUrl(input.coverUrl, "CONTENT_COVER") : undefined;
  const audioUploadId = input.type === "audio" && isLocalFile(input.audio?.url) ? await uploadsService.uploadFromUrl(input.audio.url, "CONTENT_AUDIO") : undefined;
  return { coverUploadId, audioUploadId };
}

/** Fields both create and edit accept. Empty strings are left out so the API's minimums don't trip on drafts. */
function fields(input: ContentInput) {
  const text = (s: string | undefined) => (s && s.replace(/<[^>]*>/g, "").trim() ? s : undefined);
  const seconds = input.type === "audio" && input.audio?.durationSec ? Math.round(input.audio.durationSec) : durationSeconds(input.durationLabel);
  return {
    title: input.title.trim() || undefined,
    description: input.type === "read" ? undefined : text(input.description),
    body: input.type === "read" ? text(input.article) : undefined,
    videoUrl: input.type === "video" ? input.videoUrl?.trim() || undefined : undefined,
    durationSeconds: seconds,
    series: input.series || undefined,
    group: input.group || undefined,
    showNewBadge: input.newBadge,
    access: ACCESS_CODE[input.access],
    pinToHub: input.pinned,
    sendPush: input.push,
    scheduleTimezone: ZONE_ID[input.timezone],
  };
}

const SORTS: Record<ReplySort, (a: Reply, b: Reply) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  liked: (a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt),
};

export const contentService = {
  getStats(): Promise<ContentStats> {
    return http.get("/admin/content/stats", { schema: statsSchema });
  },

  /** Members each access option reaches ("push sent to N members"). */
  audience(signal?: AbortSignal): Promise<Partial<Record<ContentAccess, number>>> {
    return http.get("/admin/content/audience", { signal, schema: audienceSchema });
  },

  async list(f: ContentFilters): Promise<ContentList> {
    const page = await http.get("/admin/content", {
      query: {
        status: STATUS_QUERY[f.status],
        type: f.type === "all" ? undefined : TYPE_CODE[f.type],
        access: ACCESS_CODE[f.access],
        group: f.group || undefined,
        series: f.series || undefined,
        q: f.search.trim() || undefined,
        page: f.page,
        pageSize: f.pageSize,
      },
      schema: contentListSchema,
    });
    const live = page.items.filter((c) => c.status === "published");
    return {
      ...page,
      tier: {
        pieces: page.tier.pieces ?? page.accessCounts[f.access] ?? page.totalItems,
        members: page.tier.members ?? 0,
        avgCompletion: page.tier.avgCompletion ?? (live.length ? Math.round(live.reduce((s, c) => s + c.completion, 0) / live.length) : 0),
        openedPerMember: page.tier.openedPerMember ?? 0,
        upgrades: page.tier.upgrades ?? live.reduce((s, c) => s + c.upgrades, 0),
      },
    };
  },

  get(id: string): Promise<ContentItem> {
    return http.get(`/admin/content/${enc(id)}`, { schema: contentSchema });
  },

  /** Month-on-month change, read from the piece's own numbers. */
  insights(id: string): Promise<ContentInsights> {
    return http.get(`/admin/content/${enc(id)}`, { schema: insightsSchema });
  },

  /** Creates a draft, or edits a piece without changing its status. Covers and audio are uploaded first. */
  async save(id: string | null, input: ContentInput): Promise<ContentItem> {
    const uploads = await uploadsFor(input);
    const body = { ...fields(input), ...uploads };
    if (id) return http.patch(`/admin/content/${enc(id)}`, { body, schema: contentSchema });
    return http.post("/admin/content", { body: { ...body, type: TYPE_CODE[input.type], publish: "DRAFT" }, schema: contentSchema });
  },

  async publish(id: string, mode: PublishMode): Promise<ContentItem> {
    if (mode.when === "schedule") {
      if (new Date(mode.at).getTime() <= Date.now()) throw new ApiError(422, "Pick a time in the future");
      await http.post(`/admin/content/${enc(id)}/schedule`, { body: scheduleBody(mode.at, mode.timezone) });
    } else {
      await http.post(`/admin/content/${enc(id)}/publish`);
    }
    // The action responses aren't documented, so read the piece back.
    return contentService.get(id);
  },

  /** Back to drafts (also cancels a schedule). Views and replies are kept. */
  async unpublish(id: string): Promise<void> {
    await http.post(`/admin/content/${enc(id)}/unpublish`);
  },

  /** Only one piece sits at the top of Dang Hub; pinning replaces it. */
  async setPinned(id: string, pinned: boolean): Promise<void> {
    if (pinned) await http.post(`/admin/content/${enc(id)}/pin`);
    else await http.delete(`/admin/content/${enc(id)}/pin`);
  },

  duplicate(id: string): Promise<ContentItem> {
    return http.post(`/admin/content/${enc(id)}/duplicate`, { schema: contentSchema });
  },

  async remove(id: string): Promise<void> {
    await http.delete(`/admin/content/${enc(id)}`);
  },
};

/* ---------- Replies ---------- */

export type RemovedReply = { reply: Reply; warned?: number };

export const replyService = {
  /** The API pages newest first with no sort; the screen's sort is applied to what came back. */
  async list(contentId: string, limit: number, sort: ReplySort): Promise<ReplyPage> {
    const page = await http.get(`/admin/content/${enc(contentId)}/replies`, {
      query: { page: 1, pageSize: Math.min(Math.max(limit, 1), 100) },
      schema: replyListSchema(contentId),
    });
    const sorted = [...page.items].sort(SORTS[sort]).sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    return { items: sorted, total: page.total, reported: page.reported, flagged: page.flagged, byTier: page.byTier };
  },

  /** A reply from DANG directly under the piece. The API takes text only (no image). */
  post(contentId: string, body: string): Promise<Reply> {
    const text = body.trim();
    if (!text) return Promise.reject(new ApiError(422, "Write something first"));
    return http.post(`/admin/content/${enc(contentId)}/replies`, { body: { body: text }, schema: replySchema(contentId) });
  },

  /** Answers a member's reply as DANG; the answer sits under it. */
  respond(contentId: string, replyId: string, body: string): Promise<Reply> {
    const text = body.trim();
    if (!text) return Promise.reject(new ApiError(422, "Write something first"));
    return http.post(`/admin/content/${enc(contentId)}/replies`, { body: { body: text, replyToId: replyId }, schema: replySchema(contentId) });
  },

  /** Only one reply is pinned per piece; pinning replaces it. */
  async pin(contentId: string, replyId: string, pinned: boolean): Promise<void> {
    const path = `/admin/content/${enc(contentId)}/replies/${enc(replyId)}/pin`;
    if (pinned) await http.post(path);
    else await http.delete(path);
  },

  /** Removes a reply (the author is told why). `warn` also gives her a strike. */
  async remove(reply: Reply, opts: { reason?: RemoveReason; warn?: boolean } = {}): Promise<RemovedReply> {
    const member = reply.author.id !== "dang";
    const res = await http.post(`/admin/content/${enc(reply.contentId)}/replies/${enc(reply.id)}/remove`, {
      body: { reason: opts.reason ?? "OTHER", alsoWarn: member && Boolean(opts.warn) },
      schema: z.unknown(),
    });
    const warned = member && opts.warn ? (num(res, "warnings", "warningCount", "strikes", "author.warnings") ?? (reply.author.warnings ?? 0) + 1) : undefined;
    return { reply, warned };
  },

  /** Warns the author without removing the reply. Returns her new warning count. */
  async warn(reply: Reply, reason: string): Promise<number> {
    if (reply.author.id === "dang") throw new ApiError(422, "You can’t warn DANG");
    const res = await http.post(`/admin/members/${enc(reply.author.id)}/warn`, {
      body: { reason, internalNote: `On a reply under a Dang Hub piece (${reply.contentId}).` },
      schema: z.unknown(),
    });
    return num(res, "warnings", "warningCount", "strikes", "strikeCount") ?? (reply.author.warnings ?? 0) + 1;
  },

  /** Clears a report by dismissing the moderation case it opened; the reply stays up. */
  async keep(reply: Reply): Promise<void> {
    if (!reply.caseId) throw new ApiError(422, "Open this report under Moderation › Reports to dismiss it.");
    await http.post(`/admin/moderation/cases/${enc(reply.caseId)}/dismiss`, { body: { note: "Reply kept up from the piece page" } });
  },
};
