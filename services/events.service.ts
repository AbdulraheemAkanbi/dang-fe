import type { Attendee, CouponInput, DangEvent, EventBucket, EventFilters, EventInput, EventList, EventsOverview, TicketStatus } from "@/features/events/types";
import { ApiError } from "./core/api-error";
import { http } from "./core/http-client";
import {
  attendeeListSchema,
  couponListSchema,
  couponSchema,
  eventListSchema,
  eventSchema,
  FORMAT_CODE,
  KIND_CODE,
  recordingSchema,
  statsSchema,
  TICKET_STATUS_CODE,
  VISIBILITY_TIER,
} from "./contracts/events.contract";
import { joinTicketSchema } from "./contracts/inner-circle.contract";
import { isLocalFile, uploadsService } from "./uploads.service";

/**
 * `/admin/events/*`. Keeps the method names the Events screens, the reminders stack and the
 * studio already call.
 */

const BASE = "/admin/events";
const enc = encodeURIComponent;

/** Which list an event belongs in (status first, then the clock). */
export function bucketOf(e: DangEvent, now = Date.now()): Exclude<EventBucket, "all"> {
  if (e.status === "draft") return "drafts";
  if (e.status === "cancelled") return "cancelled";
  if (e.status === "live") return "live";
  if (e.status === "ended" || new Date(e.endsAt).getTime() < now) return "past";
  return "upcoming";
}

async function eventBody(input: Partial<EventInput>) {
  const people = [
    ...(input.cohosts ?? []).map((name) => ({ name, type: "Co-host" })),
    ...(input.moderators ?? []).map((name) => ({ name, type: "Moderator" })),
  ];
  const venue = input.venue?.trim();
  return {
    title: input.title?.trim(),
    description: input.description,
    type: input.kind ? KIND_CODE[input.kind] : undefined,
    category: input.category?.trim() || undefined,
    locationType: input.format ? FORMAT_CODE[input.format] : undefined,
    address: input.format !== "virtual" && venue ? venue : undefined,
    platformUrl: input.format === "virtual" && venue ? venue : undefined,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    timezone: input.timezone,
    minTier: input.visibility ? VISIBILITY_TIER[input.visibility] : undefined,
    capacity: input.capacity && input.capacity > 0 ? input.capacity : undefined,
    priceMinorUnits: input.price !== undefined ? Math.round(input.price * 100) : undefined,
    currency: input.price ? "NGN" : undefined,
    tags: input.tags,
    coverUploadId: isLocalFile(input.coverUrl) ? await uploadsService.uploadFromUrl(input.coverUrl, "EVENT_COVER") : undefined,
    speakers: input.cohosts || input.moderators ? people : undefined,
  };
}

const TAB: Record<EventBucket, string> = { all: "all", upcoming: "upcoming", live: "live", drafts: "drafts", past: "past", cancelled: "cancelled" };

export const eventsService = {
  /** Stats from `/stats`, plus the live event and the next three from the list. The API's stats have no date range. */
  async overview(_range?: { from: string; to: string }): Promise<EventsOverview> {
    void _range;
    const [stats, live, upcoming] = await Promise.all([
      http.get(`${BASE}/stats`, { schema: statsSchema }),
      eventsService.live(),
      http.get(BASE, { query: { tab: "upcoming", page: 1, pageSize: 3 }, schema: eventListSchema }),
    ]);
    const trend = (n?: number) => ({ changePercent: Math.round(n ?? 0), periodLabel: "vs last month" });
    return {
      totalEvents: { value: stats.thisMonth, trend: trend(stats.trends.thisMonth) },
      totalRegistrations: { value: stats.registrations, trend: trend(stats.trends.registrations) },
      averageAttendance: { value: stats.averageAttendance, trend: trend(stats.trends.averageAttendance) },
      liveThisWeek: { value: stats.next7Days, trend: trend(stats.trends.next7Days) },
      liveNow: live[0] ?? null,
      upcoming: upcoming.items.slice(0, 3),
      performance: { registrations: stats.registrations, attendance: stats.attended },
    };
  },

  /** The API has no sort parameter, so sorting applies to the page that came back. */
  async list(f: EventFilters): Promise<EventList> {
    const res = await http.get(BASE, { query: { tab: TAB[f.bucket], q: f.search.trim() || undefined, page: f.page, pageSize: f.pageSize }, schema: eventListSchema });
    const items = [...res.items].sort((a, b) =>
      f.sort === "registrations" ? b.registrations - a.registrations : f.sort === "newest" ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt)
    );
    return { ...res, items };
  },

  async live(): Promise<DangEvent[]> {
    return (await http.get(BASE, { query: { tab: "live", page: 1, pageSize: 20 }, schema: eventListSchema })).items;
  },

  /** Everything starting in [from, to] (the calendar and the starting-soon reminders). */
  async range(from: string, to: string): Promise<DangEvent[]> {
    const res = await http.get(BASE, { query: { tab: "all", from, to, page: 1, pageSize: 100 }, schema: eventListSchema });
    return res.items.filter((e) => e.status !== "cancelled");
  },

  get: (id: string) => http.get(`${BASE}/${enc(id)}`, { schema: eventSchema }),

  async create(input: EventInput): Promise<DangEvent> {
    return http.post(BASE, { body: { ...(await eventBody(input)), publish: input.status === "published" }, schema: eventSchema });
  },
  async update(id: string, input: Partial<EventInput>): Promise<DangEvent> {
    return http.patch(`${BASE}/${enc(id)}`, { body: await eventBody(input), schema: eventSchema });
  },

  publish: (id: string) => http.post(`${BASE}/${enc(id)}/publish`),
  remove: (id: string) => http.delete(`${BASE}/${enc(id)}`),
  /**
   * The Daily room for a virtual event and a token for it (the host's token runs the room). 404 when
   * the event has no room: events made before Daily was set up have none.
   */
  async joinRoom(id: string): Promise<{ url: string }> {
    const t = await http.post(`/events/${enc(id)}/join-token`, { schema: joinTicketSchema });
    if (!t.url) throw new ApiError(404, "This event has no live room yet.");
    const url = new URL(t.url);
    if (t.token) url.searchParams.set("t", t.token);
    return { url: url.toString() };
  },
  /** Ends the live session for everyone (closes the room). */
  end: (id: string) => http.post(`${BASE}/${enc(id)}/end-live`),
  /** The API can't re-open an ended event. */
  async restart(_id: string): Promise<never> {
    void _id;
    throw new ApiError(400, "An ended session can’t be restarted. Create a new event instead.");
  },
  cancel: (id: string, reason: string, notifyAttendees = true) => http.post(`${BASE}/${enc(id)}/cancel`, { body: { reason: reason.trim(), notifyAttendees } }),
  remind: (id: string, message?: string) => http.post(`${BASE}/${enc(id)}/remind`, { body: { message: message?.trim() || undefined } }),
  recordingUrl: (id: string) => http.get(`${BASE}/${enc(id)}/recording`, { schema: recordingSchema }),

  /** First 100 registrations (the RSVP drawer). */
  async attendees(id: string): Promise<Attendee[]> {
    return (await eventsService.attendeePage(id, {})).items;
  },
  attendeePage: (id: string | null, f: { q?: string; status?: TicketStatus; checkedIn?: boolean; page?: number }) =>
    http.get(id ? `${BASE}/${enc(id)}/attendees` : `${BASE}/attendees`, {
      query: { q: f.q?.trim() || undefined, status: f.status ? TICKET_STATUS_CODE[f.status] : undefined, checkedIn: f.checkedIn, page: f.page ?? 1, pageSize: 100 },
      schema: attendeeListSchema,
    }),
  exportAttendees: (id: string) => http.download(`${BASE}/${enc(id)}/attendees/export`),

  coupons: (id: string) => http.get(`${BASE}/${enc(id)}/coupons`, { schema: couponListSchema }),
  addCoupon: (id: string, c: CouponInput) =>
    http.post(`${BASE}/${enc(id)}/coupons`, {
      body: {
        code: c.code.trim().toUpperCase(),
        kind: c.kind === "amount" ? "AMOUNT" : "PERCENT",
        value: c.kind === "amount" ? Math.round(c.value * 100) : c.value,
        maxUses: c.maxUses,
        expiresAt: c.expiresAt,
      },
      schema: couponSchema,
    }),
  updateCoupon: (id: string, couponId: string, patch: { isActive?: boolean; maxUses?: number; expiresAt?: string }) =>
    http.patch(`${BASE}/${enc(id)}/coupons/${enc(couponId)}`, { body: patch, schema: couponSchema }),
};
