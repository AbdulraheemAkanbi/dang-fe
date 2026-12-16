import type { Paginated, Trend } from "@/types/common";

export type EventFormat = "virtual" | "in-person" | "hybrid";
/** The API's event types (LIVE_ROOM | WORKSHOP | AMA | GENERAL). */
export type EventKind = "live_room" | "workshop" | "ama" | "general";
export type EventStatus = "draft" | "published" | "live" | "ended" | "cancelled";
export type RegistrationMode = "open" | "approval" | "invite";
export type Visibility = "public" | "members" | "inner-circle";

export interface Person {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
}

export interface DangEvent {
  id: string;
  title: string;
  category: string;
  kind: EventKind;
  format: EventFormat;
  description: string;
  /** Physical venue or meeting link. */
  venue: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  /** Not on the API; kept for the old screens. */
  registration?: RegistrationMode;
  visibility: Visibility;
  capacity: number;
  registrations: number;
  /** Present once the event has run. */
  attended?: number;
  replayViews?: number;
  /** Naira; 0 = free. */
  price: number;
  /** Money taken so far, from the server when it sends it. */
  revenue?: number;
  coverUrl?: string;
  host: Person;
  cohosts: string[];
  /** People who moderate chat/Q&A during the event. */
  moderators?: string[];
  speakerDescription?: string;
  tags: string[];
  notify?: boolean;
  status: EventStatus;
  /** Interested (saved) members and seats left, when the API sends them. */
  interested?: number;
  seatsLeft?: number;
  cancelReason?: string;
  /** Only while live. */
  watching?: number;
}

/** Derived from status + dates; drives the All / Upcoming / Drafts / Past chips. */
export type EventBucket = "all" | "upcoming" | "live" | "drafts" | "past" | "cancelled";

export interface EventStat {
  value: number;
  trend: Trend;
}

export interface EventsOverview {
  totalEvents: EventStat;
  totalRegistrations: EventStat;
  averageAttendance: EventStat;
  liveThisWeek: EventStat;
  liveNow: DangEvent | null;
  upcoming: DangEvent[];
  performance: { registrations: number; attendance: number };
}

export type EventSort = "newest" | "oldest" | "registrations";

export interface EventFilters {
  bucket: EventBucket;
  search: string;
  sort: EventSort;
  page: number;
  pageSize: 10 | 20 | 50;
}

export interface EventList extends Paginated<DangEvent> {
  counts: Record<EventBucket, number>;
}

export type TicketStatus = "pending" | "confirmed" | "cancelled" | "failed";

export interface Attendee extends Person {
  /** Checked in at the door (or joined, for virtual events). */
  online: boolean;
  status: "going" | "waitlist";
  ticketStatus: TicketStatus;
  ticketCode?: string;
  registeredAt?: string;
  eventTitle?: string;
}

export interface Coupon {
  id: string;
  code: string;
  kind: "percent" | "amount";
  /** Percent off, or naira off. */
  value: number;
  maxUses?: number;
  used: number;
  expiresAt?: string;
  active: boolean;
}

export interface CouponInput {
  code: string;
  kind: "percent" | "amount";
  value: number;
  maxUses?: number;
  expiresAt?: string;
}

export type EventInput = Omit<
  DangEvent,
  "id" | "registrations" | "attended" | "replayViews" | "watching" | "host"
>;
