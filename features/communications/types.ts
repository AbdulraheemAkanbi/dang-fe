
/* ---------------- Announcements ---------------- */

/** The API sends push and in-app only. */
export type Channel = "push" | "in_app";
export type AnnouncementStatus = "sent" | "scheduled" | "draft" | "sending" | "failed";
export type Tier = "baby" | "boss" | "leader" | "inner_circle";

export type Audience = { kind: "all" } | { kind: "tiers"; tiers: Tier[] } | { kind: "space"; spaceId: string; spaceName?: string };

export interface OpenTarget {
  id: string;
  group: "Spaces" | "Events" | "Courses" | "Link";
  label: string;
  detail: string;
  /** What is sent as `deepLink`. */
  link: string;
}

export interface AnnouncementImage {
  /** Data URL for a new pick, CDN URL from the API. */
  url: string;
  name: string;
  width: number;
  height: number;
  size: number;
}

/** IANA zone the schedule is read in, or "local" for each member's own time. */
export type ScheduleZone = string;

export interface SendBatch {
  zone: string;
  at: string;
  members: number;
  status: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  channels: Channel[];
  audience: Audience;
  /** "link" when a deep link is set, else null (home screen). */
  opensId: string | null;
  /** The deep link. */
  opensUrl?: string;
  image?: AnnouncementImage;
  /** Zone the scheduled time was picked in, or "local". */
  timezone?: ScheduleZone;
  /** For "local": the wall date and time in each member's zone. */
  localDate?: string;
  localTime?: string;
  status: AnnouncementStatus;
  /** Sent time, or scheduled time. */
  at?: string;
  reached?: number;
  opened?: number;
  failed?: number;
  batches?: SendBatch[];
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
  /** Wall clock picked in the form, for LOCAL schedules. */
  localDate?: string;
  localTime?: string;
  /** "now" sends, ISO schedules, null saves a draft. */
  when: "now" | string | null;
}

export interface AnnouncementFilters {
  search: string;
  status: "sent" | "scheduled" | "draft" | "all";
  audience: "all" | "tiers" | "space";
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

export interface AudienceReach {
  total: number;
  zones: { zone: string; members: number }[];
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
/** How a closed ticket ended: fixed, or closed without a fix. */
export type TicketOutcome = "fixed" | "not_fixed";

/** A staff member tickets can be assigned to (`/admin/support/assignees`). */
export interface SupportAgent {
  id: string;
  name: string;
  short: string;
  avatarUrl?: string;
  role: string;
  openTickets?: number;
}

/** The member card and account snapshot. Fields the API leaves out stay undefined. */
export interface TicketMember {
  id?: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
  planLabel: string;
  memberCode?: string;
  email: string;
  phone?: string;
  location?: string;
  streakDays?: number;
  since?: string;
  membership?: "active" | "lapsed";
  planPrice?: string;
  /** Admins only. */
  lastPayment?: { ok: boolean; at: string; amount?: number };
  renewsAt?: string;
  previousTickets?: number;
}

export interface Attachment {
  id: string;
  name: string;
  sizeKb: number;
  /** Object URL for a file picked here; server files are fetched as a 15-minute link. */
  url?: string;
  contentType?: string;
  /** A file picked here, not uploaded yet. */
  file?: File;
}

export interface TicketMessage {
  id: string;
  from: "member" | "admin";
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  body: string;
  at: string;
  internal?: boolean;
  attachments: Attachment[];
}

export interface Ticket {
  id: string;
  /** TKT-2041. */
  code: string;
  subject: string;
  preview: string;
  categoryId: string;
  categoryName: string;
  priority: TicketPriority;
  status: TicketStatus;
  outcome?: TicketOutcome;
  overdue: boolean;
  assigneeId: string | null;
  assignee: SupportAgent | null;
  member: TicketMember;
  source: string;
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
  overdue: boolean;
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

export interface SavedReply {
  id: string;
  title: string;
  body: string;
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

/** A category as the admin list returns it, with its question counts. */
export interface HelpCategoryRow extends HelpCategory {
  published: number;
  drafts: number;
  questions: number;
}

export interface HelpQuestion {
  id: string;
  categoryId: string;
  question: string;
  answer: string;
  status: "published" | "draft";
  updatedAt: string;
  /** Who last saved it, when the API says. */
  updatedBy: string | null;
  createdAt: string;
  views: number;
  /** % of votes that said it helped; null before anyone voted. */
  helpful: number | null;
}

export interface HelpStats {
  published: number;
  publishedThisMonth: number;
  drafts: number;
  draftsThisMonth: number;
  views: number;
  /** % change on last month; null when last month had none. */
  viewsChange: number | null;
  helpful: number | null;
  helpfulVotes: number;
  /** Percentage points on last month. */
  helpfulChange: number | null;
}

export interface HelpQuestionInput {
  categoryId: string;
  question: string;
  answer: string;
}
