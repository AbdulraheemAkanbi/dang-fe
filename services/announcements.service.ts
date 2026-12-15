import type { Announcement, AnnouncementFilters, AnnouncementInput, AnnouncementList, Audience, AudienceReach, CommsStats } from "@/features/communications/types";
import { ApiError } from "./core/api-error";
import { http } from "./core/http-client";
import { announcementListSchema, announcementSchema, commsStatsSchema, reachSchema, TIER_CODE } from "./contracts/announcements.contract";
import { uploadsService } from "./uploads.service";

/** `/admin/announcements/*`. Editors write drafts; sending, scheduling, cancelling and deleting need an Admin. */

const BASE = "/admin/announcements";
const enc = encodeURIComponent;
const TAB: Record<AnnouncementFilters["status"], string> = { all: "all", sent: "sent", scheduled: "scheduled", draft: "drafts" };

const audienceQuery = (a: Audience) => ({
  audience: a.kind === "all" ? "ALL" : a.kind === "tiers" ? "TIERS" : "SPACE",
  tiers: a.kind === "tiers" ? a.tiers.map((t) => TIER_CODE[t]) : undefined,
  spaceId: a.kind === "space" ? a.spaceId : undefined,
});

async function draftBody(input: AnnouncementInput) {
  const img = input.image?.url;
  const imageUploadId = img && (img.startsWith("data:") || img.startsWith("blob:")) ? await uploadsService.uploadFromUrl(img, "ANNOUNCEMENT_IMAGE") : undefined;
  return {
    title: input.title.trim(),
    body: input.message.trim(),
    imageUploadId,
    deepLink: input.opensUrl?.trim() || undefined,
    ...audienceQuery(input.audience),
    channelPush: input.channels.includes("push"),
    channelInApp: input.channels.includes("in_app"),
  };
}

export const announcementsService = {
  stats: (): Promise<CommsStats> => http.get(`${BASE}/stats`, { schema: commsStatsSchema }),

  list: (f: AnnouncementFilters): Promise<AnnouncementList> =>
    http.get(BASE, {
      query: {
        tab: TAB[f.status],
        q: f.search.trim() || undefined,
        audience: f.audience === "all" ? undefined : f.audience === "tiers" ? "TIERS" : "SPACE",
        channel: f.channel === "all" ? undefined : f.channel === "push" ? "PUSH" : "IN_APP",
        page: f.page,
        pageSize: f.pageSize,
      },
      schema: announcementListSchema,
    }),

  get: (id: string): Promise<Announcement> => http.get(`${BASE}/${enc(id)}`, { schema: announcementSchema }),

  /** How many members an audience reaches, split by time zone. */
  reach: (a: Audience): Promise<AudienceReach> => {
    const q = audienceQuery(a);
    return http.get(`${BASE}/audience`, { query: { ...q, tiers: q.tiers?.join(",") }, schema: reachSchema });
  },

  /**
   * Saves the draft (POST or PATCH), then sends or schedules it. Only drafts and failed ones can be
   * edited, so a scheduled one is cancelled back to draft first.
   */
  async save(id: string | null, input: AnnouncementInput, current?: Announcement): Promise<Announcement> {
    if (current?.status === "sent" || current?.status === "sending") throw new ApiError(409, "Sent announcements can’t be changed. Duplicate it instead.");
    const payload = await draftBody(input);
    let saved: Announcement;
    if (id) {
      if (current?.status === "scheduled") await http.post(`${BASE}/${enc(id)}/cancel`);
      saved = await http.patch(`${BASE}/${enc(id)}`, { body: payload, schema: announcementSchema });
      if (!saved.id) saved = { ...saved, id };
    } else saved = await http.post(BASE, { body: payload, schema: announcementSchema });
    if (input.when === "now") return http.post(`${BASE}/${enc(saved.id)}/send`, { schema: announcementSchema }).then((a) => ({ ...saved, ...a, id: saved.id }));
    if (input.when) {
      const body =
        input.timezone === "local"
          ? { timeMode: "LOCAL", localDate: input.localDate, localTime: input.localTime }
          : { timeMode: "FIXED", scheduledFor: input.when, timezone: input.timezone };
      return http.post(`${BASE}/${enc(saved.id)}/schedule`, { body, schema: announcementSchema }).then((a) => ({ ...saved, ...a, id: saved.id, status: "scheduled", at: a.at ?? input.when ?? undefined }));
    }
    return saved;
  },

  /** Back to drafts, unless part of it already went. */
  cancel: (id: string) => http.post(`${BASE}/${enc(id)}/cancel`),
  retry: (id: string) => http.post(`${BASE}/${enc(id)}/retry`),
  /** Delivered notifications stay with members. */
  remove: (id: string) => http.delete(`${BASE}/${enc(id)}`),

  /** No duplicate endpoint: read it and save a new draft (the image is copied when it can be fetched). */
  async duplicate(id: string): Promise<Announcement> {
    const a = await announcementsService.get(id);
    let image = a.image;
    if (image) {
      try {
        const blob = await fetch(image.url).then((r) => r.blob());
        image = { ...image, url: URL.createObjectURL(blob) };
      } catch {
        image = undefined;
      }
    }
    return announcementsService.save(null, { title: a.title, message: a.message, channels: a.channels, audience: a.audience, opensId: a.opensId, opensUrl: a.opensUrl, image, when: null });
  },
};
