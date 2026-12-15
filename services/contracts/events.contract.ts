import { z } from "zod";
import type { Attendee, Coupon, DangEvent, EventBucket, EventFormat, EventKind, EventList, EventStatus, TicketStatus, Visibility } from "@/features/events/types";
import { at, body, bool, countsOf, facet, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/events/*`. Swagger documents the request bodies but no responses, so each
 * response is read with tolerant normalisers into the Events screens' types. Tighten these once
 * real payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();
const lower = (v: string | undefined) => v?.toLowerCase().replace(/[\s-]+/g, "_");

export const KIND_CODE: Record<EventKind, "LIVE_ROOM" | "WORKSHOP" | "AMA" | "GENERAL"> = { live_room: "LIVE_ROOM", workshop: "WORKSHOP", ama: "AMA", general: "GENERAL" };
export const FORMAT_CODE: Record<EventFormat, "VIRTUAL" | "IN_PERSON" | "HYBRID"> = { virtual: "VIRTUAL", "in-person": "IN_PERSON", hybrid: "HYBRID" };
/** Visibility is a minimum tier on the API: members = any paid plan. */
export const VISIBILITY_TIER: Record<Visibility, "FREE" | "BABY" | "INNER_CIRCLE"> = { public: "FREE", members: "BABY", "inner-circle": "INNER_CIRCLE" };

const kindOf = (v: string | undefined): EventKind => (({ LIVE_ROOM: "live_room", WORKSHOP: "workshop", AMA: "ama" }) as Record<string, EventKind>)[(v ?? "").toUpperCase()] ?? "general";
const formatOf = (v: string | undefined): EventFormat => {
  const f = (v ?? "").toUpperCase();
  return f === "IN_PERSON" ? "in-person" : f === "HYBRID" ? "hybrid" : "virtual";
};
const visibilityOf = (v: string | undefined): Visibility => {
  const t = (v ?? "").toUpperCase();
  return t === "INNER_CIRCLE" ? "inner-circle" : !t || t === "FREE" ? "public" : "members";
};

function statusOf(o: unknown): EventStatus {
  const s = (str(o, "status", "state") ?? "").toUpperCase();
  if (s === "DRAFT") return "draft";
  if (s === "CANCELLED" || s === "CANCELED") return "cancelled";
  if (s === "LIVE" || bool(o, "isLive", "live.isLive") === true) return "live";
  if (s === "ENDED" || s === "COMPLETED" || s === "PAST") return "ended";
  return "published";
}

export function toEvent(v: unknown): DangEvent {
  const o = body(v);
  const speakers = rows(o, "speakers");
  const role = (x: unknown) => (str(x, "type", "role") ?? "").toLowerCase();
  const organizer = str(o, "organizerName", "organizer.name", "host.name", "createdBy.name") ?? "DANG";
  const minor = num(o, "priceMinorUnits", "price.minorUnits", "price.amountMinorUnits", "ticketPriceMinorUnits");
  const revenueMinor = num(o, "revenueMinorUnits", "revenue.minorUnits", "revenue.amountMinorUnits", "stats.revenueMinorUnits", "totals.revenueMinorUnits");
  return {
    id: str(o, "id") ?? "",
    title: str(o, "title") ?? "Untitled event",
    category: str(o, "category") ?? "",
    kind: kindOf(str(o, "type")),
    format: formatOf(str(o, "locationType", "format")),
    description: str(o, "description") ?? "",
    venue: str(o, "address", "platformUrl", "venue", "location") ?? "",
    startsAt: iso(o, "startsAt", "startAt", "scheduledAt"),
    endsAt: iso(o, "endsAt", "endAt"),
    timezone: str(o, "timezone") ?? "Africa/Lagos",
    visibility: visibilityOf(str(o, "minTier", "tier")),
    capacity: num(o, "capacity", "maxAttendees") ?? 0,
    registrations: num(o, "registrations", "registrationCount", "registeredCount", "registered", "ticketCount", "ticketsCount", "_count.tickets", "_count.registrations", "stats.registrations", "counts.tickets", "tickets.total", "tickets.confirmed", "ticketsByStatus.CONFIRMED", "counts.registrations", "attendeesCount", "rsvps") ?? 0,
    attended: num(o, "attended", "checkedIn", "attendedCount", "counts.attended"),
    replayViews: num(o, "replayViews", "recordingViews", "counts.replayViews"),
    price: minor !== undefined ? minor / 100 : (num(o, "price", "ticketPrice") ?? 0),
    revenue: revenueMinor !== undefined ? revenueMinor / 100 : num(o, "revenue"),
    coverUrl: str(o, "coverUrl", "cover.url", "coverImageUrl"),
    host: { id: organizer, name: organizer, username: "", avatarUrl: str(o, "organizer.avatarUrl", "host.avatarUrl") },
    cohosts: speakers.filter((x) => role(x) !== "moderator").map((x) => str(x, "name") ?? "").filter(Boolean),
    moderators: speakers.filter((x) => role(x) === "moderator").map((x) => str(x, "name") ?? "").filter(Boolean),
    tags: rows(o, "tags").filter((t): t is string => typeof t === "string"),
    status: statusOf(o),
    watching: num(o, "watching", "liveViewers", "participants", "live.participants"),
    interested: num(o, "interested", "interestedCount", "saves"),
    seatsLeft: num(o, "seatsLeft", "seats.left"),
    cancelReason: str(o, "cancelReason", "cancellationReason"),
  };
}

export const eventSchema = z.unknown().transform((v) => toEvent(v));

const BUCKETS: readonly Exclude<EventBucket, "all">[] = ["upcoming", "live", "drafts", "past", "cancelled"];

export const eventListSchema = z.unknown().transform((v): EventList => {
  const items = rows(v, "events").map(toEvent);
  const c = countsOf(facet(v, "tabCounts", "counts", "tabs"), (k) => lower(k) ?? k);
  const counts = Object.fromEntries(BUCKETS.map((b) => [b, c[b] ?? (b === "drafts" ? c.draft : undefined) ?? 0])) as Record<EventBucket, number>;
  const p = pageInfo(v, items.length);
  counts.all = c.all ?? p.totalItems;
  return { ...p, items, counts };
});

export interface EventStats {
  thisMonth: number;
  liveNow: number;
  next7Days: number;
  registrations: number;
  /** 0–100, or an average head count when the API sends one. */
  averageAttendance: number;
  attended: number;
  trends: Partial<Record<"thisMonth" | "registrations" | "averageAttendance" | "next7Days", number>>;
}

export const statsSchema = z.unknown().transform((raw): EventStats => {
  const o = body(raw);
  const trend = (...p: string[]) => num(o, ...p);
  return {
    thisMonth: num(o, "eventsThisMonth", "thisMonth", "events.thisMonth", "totalEvents") ?? 0,
    liveNow: num(o, "liveNow", "live") ?? 0,
    next7Days: num(o, "next7Days", "nextSevenDays", "upcoming7Days", "upcomingWeek") ?? 0,
    registrations: num(o, "registrations", "totalRegistrations", "registrations.total") ?? 0,
    averageAttendance: Math.round(num(o, "averageAttendance", "avgAttendance", "attendanceRate") ?? 0),
    attended: num(o, "attended", "checkedIn", "attendance.total") ?? 0,
    trends: {
      thisMonth: trend("eventsThisMonthChange", "trends.thisMonth"),
      registrations: trend("registrationsChange", "trends.registrations"),
      averageAttendance: trend("averageAttendanceChange", "trends.averageAttendance"),
      next7Days: trend("next7DaysChange", "trends.next7Days"),
    },
  };
});

const TICKET_STATUS: Record<string, TicketStatus> = { PENDING: "pending", CONFIRMED: "confirmed", CANCELLED: "cancelled", FAILED: "failed" };
export const TICKET_STATUS_CODE = Object.fromEntries(Object.entries(TICKET_STATUS).map(([k, v]) => [v, k])) as Record<TicketStatus, string>;

function toAttendee(v: unknown): Attendee {
  const user = at(v, "user") ?? at(v, "member") ?? at(v, "attendee") ?? v;
  const ticketStatus = TICKET_STATUS[(str(v, "status", "ticketStatus") ?? "").toUpperCase()] ?? "confirmed";
  return {
    id: str(v, "id", "ticketId") ?? str(user, "id") ?? "",
    name: str(user, "displayName", "name", "fullName", "profile.displayName") ?? str(v, "name") ?? "A member",
    username: (str(user, "handle", "username", "profile.handle") ?? "").replace(/^@/, ""),
    avatarUrl: str(user, "avatarUrl", "profile.avatarUrl"),
    online: bool(v, "checkedIn", "isCheckedIn") ?? Boolean(str(v, "checkedInAt")),
    status: ticketStatus === "pending" ? "waitlist" : "going",
    ticketStatus,
    ticketCode: str(v, "code", "ticketCode"),
    registeredAt: str(v, "createdAt", "registeredAt"),
    eventTitle: str(v, "event.title", "eventTitle"),
  };
}

export const attendeeListSchema = z.unknown().transform((v) => {
  const items = rows(v, "attendees", "registrations", "tickets").map(toAttendee);
  return { ...pageInfo(v, items.length), items, confirmed: num(v, "totals.confirmed") ?? 0, checkedIn: num(v, "totals.checkedIn") ?? 0 };
});

function toCoupon(v: unknown): Coupon {
  const kind = (str(v, "kind") ?? "").toUpperCase() === "AMOUNT" ? "amount" : "percent";
  const value = num(v, "value") ?? 0;
  return {
    id: str(v, "id") ?? "",
    code: str(v, "code") ?? "",
    kind,
    value: kind === "amount" ? value / 100 : value,
    maxUses: num(v, "maxUses"),
    used: num(v, "used", "usedCount", "uses", "ticketsUsed") ?? 0,
    expiresAt: str(v, "expiresAt"),
    active: bool(v, "isActive", "active") ?? true,
  };
}

export const couponListSchema = z.unknown().transform((v) => rows(v, "coupons").map(toCoupon));
export const couponSchema = z.unknown().transform((v) => toCoupon(body(v)));
export const recordingSchema = z.unknown().transform((v) => str(body(v), "url", "link", "downloadUrl", "playbackUrl"));
