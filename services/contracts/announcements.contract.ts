import { z } from "zod";
import type { Announcement, AnnouncementList, AnnouncementStatus, Audience, AudienceReach, Channel, CommsStats, Tier } from "@/features/communications/types";
import { at, body, bool, countsOf, facet, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/announcements/*`. Swagger documents the request bodies but no responses, so
 * each one is read with tolerant normalisers. Tighten these once real payloads have been seen.
 */

export const TIER_CODE: Record<Tier, "BABY" | "BOSS" | "LEADER" | "INNER_CIRCLE"> = { baby: "BABY", boss: "BOSS", leader: "LEADER", inner_circle: "INNER_CIRCLE" };
const TIER_OF: Record<string, Tier> = { BABY: "baby", BOSS: "boss", LEADER: "leader", INNER_CIRCLE: "inner_circle" };

function statusOf(v: string | undefined): AnnouncementStatus {
  const s = (v ?? "").toUpperCase();
  if (s === "SENT" || s === "DELIVERED" || s === "PARTIALLY_SENT" || s === "COMPLETED") return "sent";
  if (s === "SCHEDULED" || s === "QUEUED") return "scheduled";
  if (s === "SENDING" || s === "IN_PROGRESS") return "sending";
  if (s === "FAILED" || s === "PARTIALLY_FAILED") return "failed";
  return "draft";
}

export function audienceOf(o: unknown): Audience {
  const a = (str(o, "audience", "audience.type") ?? "ALL").toUpperCase();
  if (a === "TIERS")
    return {
      kind: "tiers",
      tiers: rows(o, "tiers", "audience.tiers")
        .map((t) => (typeof t === "string" ? TIER_OF[t.toUpperCase()] : undefined))
        .filter((t): t is Tier => Boolean(t)),
    };
  if (a === "SPACE") return { kind: "space", spaceId: str(o, "spaceId", "space.id", "audience.spaceId") ?? "", spaceName: str(o, "space.name", "spaceName") };
  return { kind: "all" };
}

export function toAnnouncement(v: unknown): Announcement {
  const o = body(v);
  const channels: Channel[] = [];
  if (bool(o, "channelPush", "channels.push") ?? rows(o, "channels").some((c) => String(c).toUpperCase() === "PUSH")) channels.push("push");
  if (bool(o, "channelInApp", "channels.inApp") ?? rows(o, "channels").some((c) => String(c).toUpperCase() === "IN_APP")) channels.push("in_app");
  const status = statusOf(str(o, "status"));
  const mode = (str(o, "timeMode", "schedule.timeMode") ?? "").toUpperCase();
  const reached = num(o, "reached", "recipients", "recipientCount", "stats.reached", "delivered", "sentCount");
  const opened = num(o, "opened", "opens", "openCount", "stats.opened");
  const rate = num(o, "openRate", "stats.openRate");
  const imageUrl = str(o, "imageUrl", "image.url");
  const deepLink = str(o, "deepLink");
  return {
    id: str(o, "id") ?? "",
    title: str(o, "title") ?? "",
    message: str(o, "body", "message") ?? "",
    channels,
    audience: audienceOf(o),
    opensId: deepLink ? "link" : null,
    opensUrl: deepLink,
    image: imageUrl ? { url: imageUrl, name: str(o, "image.fileName", "imageName") ?? "Image", width: num(o, "image.width") ?? 0, height: num(o, "image.height") ?? 0, size: num(o, "image.sizeBytes") ?? 0 } : undefined,
    timezone: mode === "LOCAL" ? "local" : str(o, "timezone", "scheduleTimezone"),
    localDate: str(o, "localDate"),
    localTime: str(o, "localTime"),
    status,
    at: status === "sent" || status === "failed" || status === "sending" ? str(o, "sentAt", "completedAt", "scheduledFor", "updatedAt") : status === "scheduled" ? str(o, "scheduledFor", "scheduledAt", "firstSendAt") : undefined,
    reached,
    opened: opened ?? (rate !== undefined && reached ? Math.round((rate > 1 ? rate / 100 : rate) * reached) : undefined),
    failed: num(o, "failed", "failedCount", "stats.failed"),
    batches: rows(o, "batches", "sendBatches").map((b) => ({
      zone: str(b, "timezone", "zone") ?? "",
      at: str(b, "sendAt", "scheduledFor", "sentAt") ?? "",
      members: num(b, "recipients", "members", "count") ?? 0,
      status: (str(b, "status") ?? "").toLowerCase(),
    })),
    updatedAt: str(o, "updatedAt", "createdAt") ?? new Date(0).toISOString(),
  };
}

export const announcementSchema = z.unknown().transform((v) => toAnnouncement(v));

export const announcementListSchema = z.unknown().transform((v): AnnouncementList => {
  const items = rows(v, "items", "data").map(toAnnouncement);
  const tabs = countsOf(facet(v, "tabCounts", "tabs", "counts"));
  return {
    items,
    ...pageInfo(v, items.length),
    statusCounts: { all: tabs.all ?? 0, sent: tabs.sent ?? 0, scheduled: tabs.scheduled ?? 0, draft: tabs.drafts ?? tabs.draft ?? 0, sending: 0, failed: 0 },
  };
});

/** `{ value, change }` blocks or flat numbers with `…Change`. */
const stat = (o: unknown, key: string, ...alts: string[]) => {
  for (const k of [key, ...alts]) {
    const node = at(o, k);
    if (node === undefined) continue;
    return { value: num(o, k) ?? 0, change: (isObj(node) ? num(node, "changePercent", "change", "delta") : undefined) ?? num(o, `${k}Change`, `${k}ChangePercent`) ?? 0 };
  }
  return { value: 0, change: 0 };
};

export const commsStatsSchema = z.unknown().transform((v): CommsStats => {
  const o = body(v);
  const sent = stat(o, "sentThisMonth", "sent");
  const scheduled = stat(o, "scheduled");
  const reached = stat(o, "membersReached", "reached");
  const rate = stat(o, "averageOpenRate", "openRate", "avgOpenRate");
  return {
    sentThisMonth: sent.value,
    sentChange: sent.change,
    scheduled: scheduled.value,
    queuedThisWeek: num(o, "scheduledThisWeek", "queuedThisWeek", "scheduled.thisWeek") ?? 0,
    reached: reached.value,
    reachedChange: reached.change,
    openRate: Math.round(rate.value <= 1 && rate.value > 0 ? rate.value * 100 : rate.value),
    openRateChange: rate.change,
  };
});

export const reachSchema = z.unknown().transform((v): AudienceReach => {
  const o = body(v);
  const zones = rows(o, "byTimezone", "timezones", "zones").map((z) => ({ zone: str(z, "timezone", "zone") ?? "Unknown", members: num(z, "members", "count") ?? 0 }));
  return { total: num(o, "total", "members", "count") ?? zones.reduce((n, z) => n + z.members, 0), zones };
});
