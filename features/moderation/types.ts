import type { PlanId } from "@/features/members/types";

export type ReportKind = "post" | "reply" | "message" | "profile";
export type ReportReason = "threat" | "harassment" | "spam" | "impersonation" | "privacy" | "misinformation" | "off_topic" | "other";
export type Priority = "high" | "normal" | "low";
export type ReportStatus = "open" | "in_review" | "resolved";
export type ReportScope = "all" | "unassigned" | "mine" | "resolved";

export interface Moderator {
  id: string;
  name: string;
  /** "Nifemi" in tables. */
  short: string;
  role: string;
  avatarUrl?: string;
  /** Open (unresolved) cases, from `GET /admin/moderation/assignees`. */
  openCases?: number;
  /** Open crisis signals. */
  openSignals?: number;
}

export interface Person {
  name: string;
  avatarUrl?: string;
  handle?: string;
  plan?: PlanId;
  /** ISO date the member joined. */
  since?: string;
  /** Members-store id when the person is a member, for "View full profile". */
  memberId?: string;
}

export interface Reporter {
  person: Person;
  reason: ReportReason;
  note: string;
  at: string;
}

export interface TimelineEntry {
  id: string;
  label: string;
  detail?: string;
  at: string;
  /** Draws the dot in brand colour (latest/system events). */
  accent?: boolean;
}

export interface PriorRecord {
  kind: "warned" | "dismissed" | "suspended" | "removed";
  text: string;
  at: string;
}

export type ReportOutcome = "warned" | "suspended" | "banned" | "removed" | "dismissed";

export interface Report {
  id: string;
  /** "MOD-0042", shown to people; `id` is what the API paths take. */
  code?: string;
  kind: ReportKind;
  /** The screens' grouping of the reason (Threats toggle, colours). */
  reason: ReportReason;
  /** The reason as the member picked it (Settings › Safety names them). */
  reasonLabel?: string;
  /** One-line excerpt for the table. */
  excerpt: string;
  /** Case title, e.g. "Harassment in Wealth Building". */
  title: string;
  /** "Wealth Building", "Profile", "Direct message". */
  place: string;
  author: Person;
  body: string;
  replies: number;
  reporters: Reporter[];
  raisedAt: string;
  priority: Priority;
  status: ReportStatus;
  assigneeId: string | null;
  outcome?: ReportOutcome;
  history: TimelineEntry[];
  /** The author's earlier cases (shown as "This member before today"). */
  prior: PriorRecord[];
}

/** The reported member's record, for the hover card in the Reports table. */
export interface AuthorRecord {
  /** Upheld warnings and suspensions. */
  strikes: number;
  /** Every report raised against them. */
  reports: number;
  posts: number;
  spaces: number;
}

export type ReportRow = Report & { record: AuthorRecord };

export interface ReportFilters {
  scope: ReportScope;
  search: string;
  kind: ReportKind | "all";
  reason: ReportReason | "all";
  priority: Priority | "all";
  page: number;
  pageSize: number;
}

export interface ReportList {
  items: ReportRow[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  scopeCounts: Record<ReportScope, number>;
  kindCounts: Record<ReportKind | "all", number>;
  reasonCounts: Record<ReportReason | "all", number>;
  priorityCounts: Record<Priority | "all", number>;
  /** Open (unresolved) cases per admin id, for the Assign dialog. */
  openByAssignee: Record<string, number>;
  now: number;
}

export interface ModerationStats {
  openReports: number;
  openChange: number;
  needsHuman: number;
  needsHumanChange: number;
  medianMinutes: number;
  medianFasterBy: number;
  actionsThisWeek: number;
  actionsChange: number;
  /** Tab badges. */
  reportsBadge: number;
  crisisBadge: number;
  /** Anonymous posts waiting for a moderator. */
  anonBadge: number;
}

/* ---------------- Crisis signals ---------------- */

export type CrisisStatus = "needs_human" | "checked_in" | "closed";

export interface CrisisSignal {
  id: string;
  /** "SIG-294", shown to people. */
  code?: string;
  /** "Expressions of hopelessness". */
  signal: string;
  matchedOn: string;
  confidence: "Low" | "Medium" | "High";
  text: string;
  source: "Anonymous post" | "Reply";
  space: string;
  anonymous: boolean;
  /** Display name in the post ("Anonymous Sister"). */
  displayName: string;
  postedAt: string;
  flaggedAt: string;
  replies: number;
  hearts: number;
  status: CrisisStatus;
  assigneeId: string | null;
  lookedAtById: string | null;
  unmasked: boolean;
  history: TimelineEntry[];
}

export interface CrisisFilters {
  search: string;
  status: CrisisStatus | "all";
}

export interface CrisisList {
  items: CrisisSignal[];
  counts: Record<CrisisStatus | "all", number>;
  now: number;
}

/* ---------------- Action log ---------------- */

export type LogAction =
  | "warn"
  | "suspend"
  | "lift"
  | "ban"
  | "remove"
  | "dismiss"
  | "unmask"
  | "checkin"
  | "resources"
  | "checked_in"
  | "escalate"
  | "approve"
  | "reject"
  | "close"
  | "other";

/** Groups in the Action filter. */
export type LogActionGroup = "warnings" | "suspensions" | "bans" | "removed" | "dismissed" | "reviewed" | "crisis" | "unmasks";
export type LogRange = "today" | "7d" | "30d" | "quarter" | "all";

export interface LogEntry {
  id: string;
  action: LogAction;
  /** "Chidinma Okafor" or "SIG-294". */
  subject: string;
  /** "Harassment, third report upheld". */
  reason: string;
  outcome: string;
  moderatorId: string;
  at: string;
  /** MOD-/SIG- id the action belongs to. */
  ref?: string;
  approvedById?: string;
  /** What the moderator wrote at the time. */
  note?: string;
}

export interface LogFilters {
  search: string;
  group: LogActionGroup | "all";
  moderatorId: string;
  range: LogRange;
  page: number;
  pageSize: number;
}

export interface LogList {
  items: LogEntry[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  groupCounts: Record<LogActionGroup | "all", number>;
  moderatorCounts: Record<string, number>;
  now: number;
}

/* ---------------- Action inputs ---------------- */

export interface ReportActionInput {
  action: ReportOutcome;
  why: string;
  /** Message the member reads, or the note for the log when dismissing. */
  message: string;
  /** Suspension length in hours (24, 168 and 720 are the fixed choices; anything else is custom). */
  hours?: number;
  /** Report reason id from Settings › Safety; the API refuses anything else. Not used by dismiss. */
  reasonId?: string;
  /** Remove content: also give the author a strike. */
  alsoWarn?: boolean;
}

export type CrisisActionInput =
  | { action: "checkin"; message: string; attachResources: boolean }
  | { action: "resources" }
  | { action: "checked_in" }
  | { action: "escalate"; why: string; message: string }
  | { action: "close"; note: string }
  /** `mfaToken` comes from `POST /auth/mfa/verify` just before this call. */
  | { action: "unmask"; why: string; message: string; mfaToken: string };

/* ---------------- Anonymous queue ---------------- */

export type AnonStatus = "waiting" | "approved" | "rejected";
export type AnonScope = AnonStatus | "flagged";
/** System marks: "Check this one" (safety language) or "Looks like spam". */
export type AnonFlag = "check" | "spam";
export type AnonWait = "any" | "under1h" | "1to3h" | "3to6h" | "over6h";
export type AnonRejectReason = "selling" | "identifies" | "unkind" | "not_anonymous" | "off_topic" | "other";

export interface AnonMark {
  kind: "safety" | "spam" | "clear";
  title: string;
  detail: string;
}

export interface AnonPost {
  /** The post id the API paths take. */
  id: string;
  /** "ANON-0412", shown to people. */
  code?: string;
  text: string;
  space: string;
  spaceId?: string;
  submittedAt: string;
  status: AnonStatus;
  flag: AnonFlag | null;
  /** Why it is marked, shown on the review page. */
  marks: AnonMark[];
  decidedAt?: string;
  decidedById?: string;
  rejectReason?: AnonRejectReason;
  rejectNote?: string;
  /** Crisis resources sent without approving or rejecting. */
  resourcesSentAt?: string;
  unmasked: boolean;
}

export interface AnonFilters {
  scope: AnonScope;
  search: string;
  /** Space id ("" = every space). */
  space: string;
  wait: AnonWait;
  flag: AnonFlag | "all";
  page: number;
  pageSize: number;
}

export interface AnonList {
  items: AnonPost[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  scopeCounts: Record<AnonScope, number>;
  /** Keyed by space id; "" = every space. */
  spaceCounts: Record<string, number>;
  /** Spaces with posts in this tab, for the Space filter. */
  spaces: { id: string; name: string }[];
  now: number;
}

export interface AnonStats {
  waiting: number;
  waitingChange: number;
  /** Minutes the oldest waiting post has waited, or null when nothing waits. */
  oldestMinutes: number | null;
  approvedThisWeek: number;
  approvedChange: number;
  rejectedThisWeek: number;
  rejectedChange: number;
  /** Hours a post may wait before it breaks the promise. */
  promiseHours: number;
}

/** One post on the review page, with its place in the waiting queue. */
export interface AnonReview extends AnonPost {
  position: number;
  waitingTotal: number;
  previousId: string | null;
  nextId: string | null;
  now: number;
}
