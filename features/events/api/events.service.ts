import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { eventStore, HOST, mockAttendees } from "../data/mock";
import type { Attendee, DangEvent, EventBucket, EventFilters, EventInput, EventList, EventsOverview } from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const TREND = { changePercent: 8.4, periodLabel: "vs last month" };
const WEEK = 7 * 24 * 3_600_000;

export function bucketOf(e: DangEvent, now = Date.now()): Exclude<EventBucket, "all"> | "live" {
  if (e.status === "draft") return "drafts";
  if (e.status === "live") return "live";
  if (e.status === "ended" || new Date(e.endsAt).getTime() < now) return "past";
  return "upcoming";
}

function inBucket(e: DangEvent, bucket: EventBucket): boolean {
  return bucket === "all" || bucketOf(e) === bucket;
}

function find(id: string): DangEvent {
  const e = eventStore.find((x) => x.id === id);
  if (!e) throw new ApiError(404, "Event not found");
  return e;
}

export const eventsService = {
  async overview(range: { from: string; to: string }): Promise<EventsOverview> {
    if (!isMockMode) return apiRequest<EventsOverview>("/events/overview", { query: range });
    await delay();
    const now = Date.now();
    const inRange = eventStore.filter((e) => e.startsAt >= range.from && e.startsAt <= range.to);
    const past = eventStore.filter((e) => e.attended !== undefined);
    const registrations = inRange.reduce((sum, e) => sum + e.registrations, 0);
    const attendance = inRange.reduce((sum, e) => sum + (e.attended ?? 0), 0);
    return {
      totalEvents: { value: eventStore.length, trend: TREND },
      totalRegistrations: { value: eventStore.reduce((s, e) => s + e.registrations, 0), trend: TREND },
      averageAttendance: {
        value: past.length ? Math.round(past.reduce((s, e) => s + (e.attended ?? 0), 0) / past.length) : 0,
        trend: TREND,
      },
      liveThisWeek: {
        value: eventStore.filter((e) => {
          const t = new Date(e.startsAt).getTime();
          return e.status !== "draft" && t >= now - WEEK && t <= now + WEEK;
        }).length,
        trend: TREND,
      },
      liveNow: eventStore.find((e) => e.status === "live") ?? null,
      upcoming: eventStore
        .filter((e) => bucketOf(e) === "upcoming")
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, 3),
      performance: { registrations, attendance },
    };
  },

  async list(f: EventFilters): Promise<EventList> {
    if (!isMockMode) return apiRequest<EventList>("/events", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const matching = eventStore.filter((e) => !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q));
    const counts: EventList["counts"] = {
      all: matching.length,
      upcoming: matching.filter((e) => inBucket(e, "upcoming")).length,
      drafts: matching.filter((e) => inBucket(e, "drafts")).length,
      past: matching.filter((e) => inBucket(e, "past")).length,
    };
    const rows = matching
      .filter((e) => inBucket(e, f.bucket))
      .sort((a, b) => {
        if (f.sort === "registrations") return b.registrations - a.registrations;
        return f.sort === "newest" ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt);
      });
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize).map((e) => ({ ...e })),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      counts,
    };
  },

  async live(): Promise<DangEvent[]> {
    if (!isMockMode) return apiRequest<DangEvent[]>("/events/live");
    await delay(250);
    return eventStore.filter((e) => e.status === "live").map((e) => ({ ...e }));
  },

  /** Everything overlapping [from, to) — used by the calendar. */
  async range(from: string, to: string): Promise<DangEvent[]> {
    if (!isMockMode) return apiRequest<DangEvent[]>("/events/calendar", { query: { from, to } });
    await delay(250);
    return eventStore.filter((e) => e.startsAt < to && e.endsAt >= from).map((e) => ({ ...e }));
  },

  async get(id: string): Promise<DangEvent> {
    if (!isMockMode) return apiRequest<DangEvent>(`/events/${id}`);
    await delay(200);
    return { ...find(id) };
  },

  async create(input: EventInput): Promise<DangEvent> {
    if (!isMockMode) return apiRequest<DangEvent>("/events", { method: "POST", body: input });
    await delay(500);
    const created: DangEvent = { ...input, id: createId(), registrations: 0, host: HOST };
    eventStore.unshift(created);
    return created;
  },

  async publish(id: string): Promise<DangEvent> {
    if (!isMockMode) return apiRequest<DangEvent>(`/events/${id}/publish`, { method: "POST" });
    await delay(400);
    const e = find(id);
    e.status = "published";
    return { ...e };
  },

  async remove(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/events/${id}`, { method: "DELETE" });
    await delay(300);
    const i = eventStore.findIndex((e) => e.id === id);
    if (i >= 0) eventStore.splice(i, 1);
  },

  async end(id: string): Promise<DangEvent> {
    if (!isMockMode) return apiRequest<DangEvent>(`/events/${id}/end`, { method: "POST" });
    await delay(400);
    const e = find(id);
    e.status = "ended";
    e.endsAt = new Date().toISOString();
    e.attended = e.watching ?? e.registrations;
    delete e.watching;
    return { ...e };
  },

  /** Re-open an event that was ended by mistake. */
  async restart(id: string): Promise<DangEvent> {
    if (!isMockMode) return apiRequest<DangEvent>(`/events/${id}/restart`, { method: "POST" });
    await delay(400);
    const e = find(id);
    e.status = "live";
    e.endsAt = new Date(Date.now() + 2 * 3_600_000).toISOString();
    e.watching = e.attended ?? e.registrations;
    delete e.attended;
    return { ...e };
  },

  async attendees(id: string): Promise<Attendee[]> {
    if (!isMockMode) return apiRequest<Attendee[]>(`/events/${id}/attendees`);
    await delay(250);
    return mockAttendees(id, find(id).registrations);
  },
};
