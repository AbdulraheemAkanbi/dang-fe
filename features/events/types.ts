import type { Paginated, Trend } from "@/types/common";

export type EventFormat = "virtual" | "in-person" | "hybrid";
export type EventKind = "workshop" | "meetup" | "panel" | "masterclass" | "social" | "community";
export type EventStatus = "draft" | "published" | "live" | "ended";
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
  registration: RegistrationMode;
  visibility: Visibility;
  capacity: number;
  registrations: number;
  /** Present once the event has run. */
  attended?: number;
  replayViews?: number;
  /** Naira; 0 = free. */
  price: number;
  coverUrl?: string;
  host: Person;
  cohosts: string[];
  /** People who moderate chat/Q&A during the event. */
  moderators?: string[];
  speakerDescription: string;
  tags: string[];
  notify: boolean;
  status: EventStatus;
  /** Only while live. */
  watching?: number;
}

/** Derived from status + dates; drives the All / Upcoming / Drafts / Past chips. */
export type EventBucket = "all" | "upcoming" | "drafts" | "past";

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

export interface Attendee extends Person {
  online: boolean;
  status: "going" | "waitlist";
}

export type EventInput = Omit<
  DangEvent,
  "id" | "registrations" | "attended" | "replayViews" | "watching" | "host"
>;
