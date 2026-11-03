import type { PlanId } from "@/features/members/types";

export type ReportKind = "post" | "reply" | "message" | "profile";
export type ReportReason = "harassment" | "spam" | "impersonation" | "privacy" | "misinformation" | "off_topic" | "other";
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
  kind: ReportKind;
  reason: ReportReason;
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
  items: Report[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  scopeCounts: Record<ReportScope, number>;
  kindCounts: Record<ReportKind | "all", number>;
  reasonCounts: Record<ReportReason | "all", number>;
  priorityCounts: Record<Priority | "all", number>;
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
}

/* ---------------- Crisis signals ---------------- */

export type CrisisStatus = "needs_human" | "checked_in" | "closed";

export interface CrisisSignal {
  id: string;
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
  | "escalate";

/** Groups in the Action filter. */
export type LogActionGroup = "warnings" | "suspensions" | "bans" | "removed" | "dismissed" | "unmasks";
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
  /** Suspension length in hours. */
  hours?: number;
}

export type CrisisActionInput =
  | { action: "checkin"; message: string; attachResources: boolean }
  | { action: "resources" }
  | { action: "checked_in" }
  | { action: "escalate"; why: string; message: string }
  | { action: "unmask"; why: string; message: string };
