import type { PlanId } from "@/features/members/types";

/* ---------------- Announcements ---------------- */

export type Channel = "push" | "in_app" | "email";
export type AnnouncementStatus = "sent" | "scheduled" | "draft";
export type Tier = "baby" | "boss" | "leader";

export type Audience = { kind: "all" } | { kind: "tiers"; tiers: Tier[] } | { kind: "space"; spaceId: string };

export interface OpenTarget {
  id: string;
  group: "Dang Lifestyle" | "Spaces" | "Events" | "Courses" | "Link";
  label: string;
  detail: string;
  /** Only for pasted links. */
  url?: string;
}

export interface AnnouncementImage {
  /** Data URL in mock mode, CDN URL from the API. */
  url: string;
  name: string;
  width: number;
  height: number;
  size: number;
}

/** IANA zone the schedule is read in, or "local" for each member's own time. */
export type ScheduleZone = string;

export interface Announcement {
  id: string;
  title: string;
  message: string;
  channels: Channel[];
  audience: Audience;
  opensId: string | null;
  /** Pasted link target, when `opensId` is "link". */
  opensUrl?: string;
  image?: AnnouncementImage;
  /** Zone the scheduled time was picked in. */
  timezone?: ScheduleZone;
  status: AnnouncementStatus;
  /** Sent time, or scheduled time. */
  at?: string;
  reached?: number;
  opened?: number;
  updatedAt: string;
}

export interface AnnouncementInput {
  title: string;
  message: string;
  channels: Channel[];
  audience: Audience;
  opensId: string | null;
  opensUrl?: string;
  image?: AnnouncementImage;
  timezone?: ScheduleZone;
  /** "now" sends, ISO schedules, null saves a draft. */
  when: "now" | string | null;
}

export interface AnnouncementFilters {
  search: string;
  status: AnnouncementStatus | "all";
  audience: Tier | "space" | "all";
  channel: Channel | "all";
  page: number;
  pageSize: number;
}

export interface AnnouncementList {
  items: Announcement[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  statusCounts: Record<AnnouncementStatus | "all", number>;
}

export interface CommsStats {
  sentThisMonth: number;
  sentChange: number;
  scheduled: number;
  queuedThisWeek: number;
  reached: number;
  reachedChange: number;
  openRate: number;
  openRateChange: number;
}

/* ---------------- Support ---------------- */

export type TicketStatus = "open" | "waiting" | "resolved";
export type TicketPriority = "high" | "normal" | "low";
export type TicketScope = "all" | "unassigned" | "mine" | "resolved";

export interface TicketMember {
  name: string;
  avatarUrl?: string;
  plan: PlanId;
  memberId?: string;
  email: string;
  phone: string;
  location: string;
  streakDays: number;
  since: string;
  membership: "active" | "lapsed";
  lastPayment: { ok: boolean; at: string };
  renewsAt: string;
  previousTickets: number;
}

export interface Attachment {
  id: string;
  name: string;
  sizeKb: number;
  /** Object/data URL when one exists; mock attachments have none. */
  url?: string;
}

export interface TicketMessage {
  id: string;
  from: "member" | "admin";
  /** Admin id for admin messages. */
  authorId?: string;
  body: string;
  at: string;
  internal?: boolean;
  attachments: Attachment[];
}

export interface Ticket {
  id: string;
  subject: string;
  categoryId: string;
  priority: TicketPriority;
  status: TicketStatus;
  assigneeId: string | null;
  member: TicketMember;
  source: "Help Centre" | "In-app chat" | "Email";
  createdAt: string;
  updatedAt: string;
  firstReplyMinutes: number | null;
  messages: TicketMessage[];
}

export interface TicketFilters {
  scope: TicketScope;
  search: string;
  categoryId: string;
  priority: TicketPriority | "all";
  assigneeId: string;
  page: number;
  pageSize: number;
}

export interface TicketList {
  items: Ticket[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  scopeCounts: Record<TicketScope, number>;
  categoryCounts: Record<string, number>;
  priorityCounts: Record<TicketPriority | "all", number>;
  assigneeCounts: Record<string, number>;
  now: number;
}

export interface SupportStats {
  open: number;
  openChange: number;
  unassigned: number;
  unassignedChange: number;
  firstReplyMinutes: number;
  fasterByMinutes: number;
  resolvedThisWeek: number;
  resolvedChange: number;
}

/* ---------------- Help Centre ---------------- */

export type CategoryIcon = "user" | "card" | "message" | "book" | "calendar" | "shield" | "users" | "bag";

export interface HelpCategory {
  id: string;
  name: string;
  description: string;
  icon: CategoryIcon;
  color: string;
  visible: boolean;
}

export interface HelpQuestion {
  id: string;
  categoryId: string;
  question: string;
  answer: string;
  status: "published" | "draft";
  updatedAt: string;
  updatedBy: string;
  createdAt: string;
  views: number;
  helpful: number;
  order: number;
}

export interface HelpStats {
  published: number;
  publishedChange: number;
  drafts: number;
  draftsChange: number;
  views: number;
  viewsChange: number;
  helpful: number;
  helpfulChange: number;
}
