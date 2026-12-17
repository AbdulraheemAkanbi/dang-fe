import { z } from "zod";
import type {
  AnonFlag,
  AnonMark,
  AnonPost,
  AnonRejectReason,
  AnonReview,
  AnonScope,
  AnonStats,
  AuthorRecord,
  CrisisSignal,
  CrisisStatus,
  LogAction,
  LogActionGroup,
  LogEntry,
  ModerationStats,
  Moderator,
  Person,
  Priority,
  PriorRecord,
  Report,
  ReportKind,
  ReportOutcome,
  ReportReason,
  ReportRow,
  ReportScope,
  Reporter,
  TimelineEntry,
} from "@/features/moderation/types";
import type { PlanId } from "@/features/members/types";

/**
 * Request and response shapes for `/admin/moderation/*` (and the member sanctions it leans on).
 *
 * Swagger documents the request bodies but none of the responses, so every response goes through
 * a tolerant normaliser: it reads the likely field names (plain arrays or `{ items | data }` pages,
 * nested `profile` / `user` objects, UPPER_CASE enums) and returns the screens' own types.
 * Tighten these once real payloads have been seen. In development a parse that finds no rows logs
 * the raw body (see `services/moderation.service.ts`).
 */

/* ---------- Reading loose JSON ---------- */

type Obj = Record<string, unknown>;

export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * An uploaded picture's link. The API isn't consistent about the name (`imageUrl` on events,
 * `coverImageUrl` on content and posts, `coverUrl` elsewhere), so every cover reader checks all of
 * them. `first` names are tried before the shared list.
 */
export function imageUrl(o: unknown, ...first: string[]): string | undefined {
  return str(o, ...first, "coverImageUrl", "imageUrl", "coverUrl", "cover.url", "coverImage.url", "coverUpload.url", "image.url", "thumbnailUrl");
}

/** Reads `a.b.c` from a loose object. */
export function at(o: unknown, path: string): unknown {
  let cur: unknown = o;
  for (const part of path.split(".")) {
    if (!isObj(cur)) return undefined;
    cur = cur[part];
  }
  return cur;
}

/** The first non-empty string among the paths (numbers are stringified). */
export function str(o: unknown, ...paths: string[]): string | undefined {
  for (const p of paths) {
    const v = at(o, p);
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number") return String(v);
  }
  return undefined;
}

/** The first number among the paths; `{ value | count | current }` objects and numeric strings count. */
export function num(o: unknown, ...paths: string[]): number | undefined {
  for (const p of paths) {
    let v = at(o, p);
    if (isObj(v)) v = v.value ?? v.count ?? v.current ?? v.total;
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) return Number(v);
  }
  return undefined;
}

export function bool(o: unknown, ...paths: string[]): boolean | undefined {
  for (const p of paths) {
    const v = at(o, p);
    if (typeof v === "boolean") return v;
  }
  return undefined;
}

/** A plain array, or the array under `items | data | results | rows` (also one level down in `data`). */
export function rows(v: unknown, ...paths: string[]): unknown[] {
  for (const p of paths) {
    const x = at(v, p);
    if (Array.isArray(x)) return x;
  }
  if (Array.isArray(v)) return v;
  for (const k of ["items", "data", "results", "rows", "data.items", "data.data"]) {
    const x = at(v, k);
    if (Array.isArray(x)) return x;
  }
  return [];
}

/** The object itself, or what it wraps in `data`. */
export const body = (v: unknown): Obj => (isObj(v) && isObj(v.data) && !Array.isArray(v.data) ? v.data : isObj(v) ? v : {});

const lower = (v: string | undefined) => v?.toLowerCase().replace(/[\s-]+/g, "_");

/** `{ SUPER_ADMIN: 1 }`, `[{ key, count }]` or `[{ value, count }]` → a plain record keyed by the transformed key. */
export function countsOf(v: unknown, key: (k: string) => string = (k) => k): Record<string, number> {
  const out: Record<string, number> = {};
  if (Array.isArray(v)) {
    for (const e of v) {
      const k = str(e, "key", "value", "id", "name", "label", "tab", "group", "kind", "reason", "adminId");
      const n = num(e, "count", "total");
      if (k !== undefined && n !== undefined) out[key(k)] = (out[key(k)] ?? 0) + n;
    }
  } else if (isObj(v)) {
    for (const [k, n] of Object.entries(v)) {
      const c = typeof n === "number" ? n : num(n, "count", "total");
      if (c !== undefined) out[key(k)] = (out[key(k)] ?? 0) + c;
    }
  }
  return out;
}

export interface PageInfo {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/**
 * The API's list shape is `{ items, page, pageSize, total, totalPages, hasNext, hasPrevious }`
 * (documented on `/spaces`); the `meta.*` / `pagination.*` spellings are kept as fallbacks.
 * Without a total, `hasNext` still opens the next page so the table never stops at page 1.
 */
export function pageInfo(v: unknown, count: number): PageInfo {
  const page = num(v, "page", "meta.page", "pagination.page", "currentPage") ?? 1;
  const pageSize = num(v, "pageSize", "limit", "perPage", "meta.pageSize", "meta.limit", "pagination.pageSize", "pagination.limit") ?? Math.max(count, 1);
  const total = num(v, "total", "totalItems", "totalCount", "count", "meta.total", "meta.totalItems", "meta.totalCount", "pagination.total", "pagination.totalItems", "pagination.totalCount");
  const hasNext = bool(v, "hasNext", "hasMore", "meta.hasNext", "pagination.hasNext");
  const totalPages =
    num(v, "totalPages", "pageCount", "meta.totalPages", "pagination.totalPages") ??
    (total !== undefined ? Math.max(1, Math.ceil(total / pageSize)) : hasNext ? page + 1 : page);
  const totalItems = total ?? (page - 1) * pageSize + count + (hasNext ? 1 : 0);
  return { page, pageSize, totalItems, totalPages };
}

/** Facet counts live in `counts`, `tabCounts`, `facets.x` or `tabs`, depending on the endpoint. */
export function facet(v: unknown, ...names: string[]): unknown {
  for (const n of names) {
    for (const p of [n, `counts.${n}`, `facets.${n}`, `meta.${n}`]) {
      const x = at(v, p);
      if (x !== undefined && x !== null) return x;
    }
  }
  return undefined;
}

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();

/* ---------- People ---------- */

/** Every staff member seen in a response, so names resolve for people who are no longer assignable. */
export const seenStaff = new Map<string, Moderator>();

const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

const ROLE_NAME: Record<string, string> = {
  SUPER_ADMIN: "Owner",
  OWNER: "Owner",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  EDITOR: "Editor",
};

/** A staff member as embedded in a case, signal or log line, or a row of `/assignees`. */
export function toModerator(v: unknown): Moderator | null {
  if (typeof v === "string") return seenStaff.get(v) ?? null;
  if (!isObj(v)) return null;
  const id = str(v, "userId", "adminId", "user.id", "id");
  if (!id) return null;
  const email = str(v, "email", "user.email");
  const name =
    str(v, "name", "displayName", "fullName", "profile.displayName", "user.displayName", "user.name", "user.profile.displayName") ??
    email?.split("@")[0] ??
    "A moderator";
  const role = str(v, "role", "user.role") ?? "";
  const m: Moderator = {
    id,
    name,
    short: firstName(name),
    role: ROLE_NAME[role.toUpperCase()] ?? role,
    avatarUrl: str(v, "avatarUrl", "photoUrl", "profile.avatarUrl", "user.avatarUrl", "user.profile.avatarUrl"),
    openCases: num(v, "openCases", "load.openCases"),
    openSignals: num(v, "openSignals", "load.openSignals"),
  };
  seenStaff.set(id, { ...seenStaff.get(id), ...m });
  return m;
}

/** Reads a staff reference that may be an id string or an embedded person. */
function staffId(o: unknown, idPaths: string[], objPaths: string[]): string | null {
  for (const p of objPaths) {
    const m = toModerator(at(o, p));
    if (m) return m.id;
  }
  return str(o, ...idPaths) ?? null;
}

const PLANS: Record<string, PlanId> = { FREE: "free", BABY: "baby", LEADER: "leader", BOSS: "boss", LEADER_ANNUAL: "leader", INNER_CIRCLE: "boss" };

function toPerson(v: unknown, fallbackName = "Unknown member"): Person {
  if (!isObj(v)) return { name: fallbackName };
  const tier = str(v, "tier", "plan", "membership.tier", "user.tier")?.toUpperCase().replace(/^DANG_/, "");
  return {
    name:
      str(v, "displayName", "name", "fullName", "profile.displayName", "user.profile.displayName", "user.displayName") ??
      (bool(v, "anonymous", "isAnonymous") ? "Anonymous" : fallbackName),
    avatarUrl: str(v, "avatarUrl", "photoUrl", "profile.avatarUrl", "user.profile.avatarUrl"),
    handle: str(v, "handle", "username", "profile.handle", "user.username")?.replace(/^@?/, "@"),
    plan: tier ? PLANS[tier] : undefined,
    since: str(v, "memberSince", "joinedAt", "createdAt", "user.createdAt"),
    memberId: str(v, "userId", "memberId", "user.id", "id"),
  };
}

/* ---------- Enums ---------- */

const KINDS: Record<string, ReportKind> = { POST: "post", REPLY: "reply", COMMENT: "reply", MESSAGE: "message", DM: "message", PROFILE: "profile", USER: "profile" };
export const KIND_CODE: Record<ReportKind, string> = { post: "POST", reply: "REPLY", message: "MESSAGE", profile: "PROFILE" };

export const PRIORITY_CODE: Record<Priority, "HIGH" | "NORMAL" | "LOW"> = { high: "HIGH", normal: "NORMAL", low: "LOW" };

/**
 * Report reasons are free text set in Settings › Safety. The screens group them into a fixed set
 * (for the Threats toggle and the reason labels); anything unrecognised is "other".
 */
export function reasonKey(label: string | undefined): ReportReason {
  const l = (label ?? "").toLowerCase();
  if (/threat|violen|kill|hurt/.test(l)) return "threat";
  if (/harass|bully|insult|abuse|hate/.test(l)) return "harassment";
  if (/spam|scam|sell|promot|advert/.test(l)) return "spam";
  if (/imperson|fake|pos(ing|e) as/.test(l)) return "impersonation";
  if (/privacy|private|personal|dox|screenshot/.test(l)) return "privacy";
  if (/misinfo|false|mislead/.test(l)) return "misinformation";
  if (/off.?topic|wrong space/.test(l)) return "off_topic";
  return "other";
}

function outcomeOf(v: string | undefined): ReportOutcome | undefined {
  const l = (v ?? "").toLowerCase();
  if (!l) return undefined;
  if (l.includes("warn")) return "warned";
  if (l.includes("suspend")) return "suspended";
  if (l.includes("ban")) return "banned";
  if (l.includes("remov")) return "removed";
  if (l.includes("dismiss")) return "dismissed";
  return undefined;
}

function statusOf(v: string | undefined): Report["status"] {
  const l = lower(v);
  if (l === "resolved" || l === "closed") return "resolved";
  if (l === "in_review" || l === "assigned") return "in_review";
  return "open";
}

/* ---------- Report cases ---------- */

function toTimeline(v: unknown, i: number): TimelineEntry {
  const label =
    str(v, "label", "title", "summary", "text", "description") ??
    [str(v, "action", "type")?.replace(/_/g, " ").toLowerCase(), str(v, "actor.name", "actor.displayName", "by.name")].filter(Boolean).join(" by ");
  return {
    id: str(v, "id") ?? `h${i}`,
    label: label ? label[0]!.toUpperCase() + label.slice(1) : "Updated",
    detail: str(v, "detail", "reason", "note"),
    at: iso(v, "at", "createdAt", "timestamp"),
    accent: i === 0,
  };
}

function toPrior(v: unknown): PriorRecord {
  const kind = outcomeOf(str(v, "kind", "type", "action", "outcome")) ?? "dismissed";
  return {
    kind: kind === "banned" ? "suspended" : kind,
    text: str(v, "text", "summary", "label", "reason", "title") ?? kind,
    at: iso(v, "at", "createdAt", "resolvedAt"),
  };
}

function toReporter(v: unknown): Reporter {
  const label = str(v, "reason.label", "reason.name", "reason", "reasonLabel");
  return {
    person: toPerson(at(v, "reporter") ?? at(v, "reportedBy") ?? at(v, "user") ?? v, "A member"),
    reason: reasonKey(label),
    note: str(v, "note", "details", "comment", "message", "description") ?? "",
    at: iso(v, "at", "createdAt", "reportedAt"),
  };
}

function toRecord(v: unknown): AuthorRecord {
  const src = at(v, "record") ?? at(v, "memberRecord") ?? at(v, "reportedMember.record") ?? at(v, "reportedMember.counts") ?? at(v, "member.counts") ?? v;
  return {
    strikes: num(src, "strikes", "strikeCount", "warnings") ?? 0,
    reports: num(src, "reports", "reportCount", "reportsAgainst") ?? 0,
    posts: num(src, "posts", "postCount") ?? 0,
    spaces: num(src, "spaces", "spaceCount") ?? 0,
  };
}

/** One case, from the list or `GET /cases/{id}`. */
export function toReport(v: unknown): ReportRow {
  const reports = rows(v, "reports", "reporters");
  const kind = KINDS[(str(v, "kind", "targetType", "type", "target.kind") ?? "POST").toUpperCase()] ?? "post";
  const reasonLabel =
    str(v, "reason.label", "reason.name", "reason", "topReason", "primaryReason", "reasons.0.label", "reasons.0.reason", "reasons.0") ??
    str(reports[0], "reason.label", "reason.name", "reason");
  const place =
    str(v, "place", "space.name", "spaceName", "target.space.name", "content.space.name") ??
    (kind === "profile" ? "Profile" : kind === "message" ? "Direct message" : "Community");
  const anonymous = bool(v, "anonymous", "isAnonymous", "content.anonymous", "target.anonymous") ?? false;
  const authorRaw = at(v, "reportedMember") ?? at(v, "member") ?? at(v, "author") ?? at(v, "target.author") ?? at(v, "content.author");
  const author = anonymous ? { name: "Anonymous" } : toPerson(authorRaw);
  const text = str(v, "content.body", "content.text", "body", "text", "target.body", "target.content", "content");
  const excerpt = str(v, "excerpt", "preview", "content.excerpt", "target.excerpt") ?? text?.slice(0, 140) ?? "";
  const reason = reasonKey(reasonLabel);
  const history = rows(v, "history", "timeline", "events");
  const prior = rows(v, "prior", "memberHistory", "previousCases", "reportedMember.history", "member.history");
  return {
    id: str(v, "id", "caseId") ?? "",
    code: str(v, "code", "caseNumber", "reference", "ref", "displayId"),
    kind,
    reason,
    reasonLabel: reasonLabel ?? "Something else",
    excerpt,
    title: str(v, "title") ?? `${reasonLabel ?? "Report"} in ${place}`,
    place,
    author,
    body: text ?? excerpt,
    replies: num(v, "replies", "replyCount", "content.replyCount", "target.replyCount") ?? 0,
    reporters: reports.map(toReporter),
    raisedAt: iso(v, "raisedAt", "createdAt", "openedAt", "firstReportedAt"),
    priority: (lower(str(v, "priority")) as Priority | undefined) ?? "normal",
    status: statusOf(str(v, "status")),
    assigneeId: staffId(v, ["assigneeId", "assignedToId"], ["assignee", "assignedTo"]),
    outcome: outcomeOf(str(v, "outcome", "resolution", "decision", "action")),
    history: history.map(toTimeline),
    prior: prior.map(toPrior),
    record: toRecord(v),
  };
}

export interface CaseList extends PageInfo {
  items: ReportRow[];
  scopeCounts: Record<ReportScope, number>;
  kindCounts: Record<ReportKind | "all", number>;
  reasonCounts: Record<ReportReason | "all", number>;
  priorityCounts: Record<Priority | "all", number>;
}

const withAll = <K extends string>(r: Record<string, number>, keys: readonly K[], all?: number) => {
  const out = { all: all ?? Object.values(r).reduce((a, b) => a + b, 0) } as Record<K | "all", number>;
  for (const k of keys) out[k] = r[k] ?? 0;
  return out;
};

export const caseListSchema = z.unknown().transform((v): CaseList => {
  const items = rows(v, "cases").map(toReport);
  const info = pageInfo(v, items.length);
  const tabs = countsOf(facet(v, "tabs", "tabCounts", "scopeCounts", "counts"), (k) => lower(k) ?? k);
  const kinds = countsOf(facet(v, "kind", "kinds", "kindCounts"), (k) => KINDS[k.toUpperCase()] ?? lower(k) ?? k);
  const reasons = countsOf(facet(v, "reason", "reasons", "reasonCounts"), reasonKey);
  const priorities = countsOf(facet(v, "priority", "priorities", "priorityCounts"), (k) => lower(k) ?? k);
  return {
    ...info,
    items,
    scopeCounts: { all: tabs.all ?? 0, unassigned: tabs.unassigned ?? 0, mine: tabs.mine ?? 0, resolved: tabs.resolved ?? 0 },
    kindCounts: withAll(kinds, ["post", "reply", "message", "profile"] as const, info.totalItems),
    reasonCounts: withAll(reasons, ["threat", "harassment", "spam", "impersonation", "privacy", "misinformation", "off_topic", "other"] as const, info.totalItems),
    priorityCounts: withAll(priorities, ["high", "normal", "low"] as const, info.totalItems),
  };
});

export const caseSchema = z.unknown().transform((v) => toReport(body(v)));

export const assigneesSchema = z.unknown().transform((v) =>
  rows(v, "assignees", "admins")
    .map(toModerator)
    .filter((m): m is Moderator => m !== null)
);

export const statsSchema = z.unknown().transform((raw): Omit<ModerationStats, "anonBadge"> => {
  const v = body(raw);
  const open = num(v, "openReports", "open", "openCases", "reports.open") ?? 0;
  const urgent = num(v, "urgent", "needsHuman", "urgentToday", "crisis.needsHuman") ?? 0;
  return {
    openReports: open,
    openChange: num(v, "openChange", "open.change", "openReports.change", "changes.open") ?? 0,
    needsHuman: urgent,
    needsHumanChange: num(v, "urgentChange", "urgent.change", "needsHumanChange", "changes.urgent") ?? 0,
    medianMinutes: num(v, "medianMinutesToAct", "medianMinutes", "medianTimeToActMinutes", "medianTimeToAct") ?? 0,
    medianFasterBy: num(v, "medianFasterBy", "medianChange", "medianTimeToAct.change", "changes.median") ?? 0,
    actionsThisWeek: num(v, "actionsThisWeek", "actions", "actionsWeek") ?? 0,
    actionsChange: num(v, "actionsChange", "actionsThisWeek.change", "changes.actions") ?? 0,
    reportsBadge: num(v, "reportsBadge", "badges.reports") ?? open,
    crisisBadge: num(v, "crisisBadge", "badges.crisis", "crisisOpen", "signals") ?? urgent,
  };
});

/** `GET /admin/dashboard/needs-attention`: only the anonymous queue count is used here. */
export const anonWaitingSchema = z.unknown().transform((v) => num(body(v), "anonymousAwaitingReview", "anonymousPending", "anonymous", "anonymousPosts", "pendingAnonymous") ?? 0);

/* ---------- Crisis signals ---------- */

const CATEGORY_LABEL: Record<string, string> = {
  HOPELESSNESS: "Expressions of hopelessness",
  SELF_HARM: "Self-harm language",
  UNSAFE_AT_HOME: "Unsafe at home",
};

function crisisStatus(v: string | undefined): CrisisStatus {
  const l = lower(v);
  if (l === "checked_in") return "checked_in";
  if (l === "closed" || l === "resolved") return "closed";
  return "needs_human";
}

function confidenceOf(v: unknown): CrisisSignal["confidence"] {
  const c = str(v, "confidence", "strength", "matchStrength")?.toUpperCase();
  if (c === "HIGH" || c === "STRONG") return "High";
  if (c === "LOW") return "Low";
  return "Medium";
}

export function toSignal(v: unknown): CrisisSignal {
  const category = str(v, "category", "signalCategory")?.toUpperCase();
  const anonymous = bool(v, "anonymous", "isAnonymous", "post.anonymous", "post.isAnonymous") ?? true;
  const kind = str(v, "sourceType", "kind", "targetType")?.toUpperCase();
  return {
    id: str(v, "id", "signalId") ?? "",
    code: str(v, "code", "reference", "ref", "displayId"),
    signal: str(v, "signal", "categoryLabel") ?? (category ? (CATEGORY_LABEL[category] ?? category.replace(/_/g, " ").toLowerCase()) : "Crisis language"),
    matchedOn: str(v, "matchedOn", "matchedPhrase", "matched", "keyword.phrase", "keyword", "phrase") ?? "",
    confidence: confidenceOf(v),
    text: str(v, "text", "post.body", "post.content", "content.body", "body", "excerpt") ?? "",
    source: kind === "REPLY" ? "Reply" : "Anonymous post",
    space: str(v, "space.name", "spaceName", "post.space.name") ?? "Community",
    anonymous,
    displayName: str(v, "displayName", "post.displayName", "author.displayName") ?? (anonymous ? "Anonymous Sister" : "A member"),
    postedAt: iso(v, "postedAt", "post.createdAt", "createdAt"),
    flaggedAt: iso(v, "flaggedAt", "detectedAt", "createdAt"),
    replies: num(v, "replies", "replyCount", "post.replyCount") ?? 0,
    hearts: num(v, "hearts", "reactions", "reactionCount", "likes", "post.reactionCount") ?? 0,
    status: crisisStatus(str(v, "status", "tab")),
    assigneeId: staffId(v, ["assigneeId"], ["assignee", "assignedTo"]),
    lookedAtById: staffId(v, ["lookedAtById", "lastViewedById", "seenById"], ["lookedAtBy", "lastViewedBy", "seenBy", "lastActor"]),
    unmasked: bool(v, "unmasked", "isUnmasked") ?? false,
    history: rows(v, "history", "timeline", "events").map(toTimeline),
  };
}

export interface SignalPage {
  items: CrisisSignal[];
  counts: Partial<Record<CrisisStatus, number>>;
  totalPages: number;
}

export const signalListSchema = z.unknown().transform((v): SignalPage => {
  const counts = countsOf(facet(v, "tabs", "tabCounts", "counts"), (k) => crisisStatus(k));
  const items = rows(v, "signals").map(toSignal);
  return { items, counts, totalPages: pageInfo(v, items.length).totalPages };
});

export const signalSchema = z.unknown().transform((v) => toSignal(body(v)));

/* ---------- Action log ---------- */

/** API action codes → the log's own actions. Unknown codes fall back by keyword. */
function logActionOf(v: string | undefined): LogAction {
  const l = (v ?? "").toLowerCase();
  if (l.includes("lift") || l.includes("unsuspend")) return "lift";
  if (l.includes("unmask") || l.includes("reveal")) return "unmask";
  if (l.includes("warn")) return "warn";
  if (l.includes("suspend")) return "suspend";
  if (l.includes("unban")) return "lift";
  if (l.includes("ban")) return "ban";
  if (l.includes("remov")) return "remove";
  if (l.includes("dismiss")) return "dismiss";
  if (l.includes("checked_in") || l.includes("mark_checked")) return "checked_in";
  if (l.includes("check")) return "checkin";
  if (l.includes("resource")) return "resources";
  if (l.includes("escalat")) return "escalate";
  if (l.includes("approv")) return "approve";
  if (l.includes("reject")) return "reject";
  if (l.includes("close")) return "close";
  return "other";
}

export const LOG_GROUP_CODE: Record<LogActionGroup, string> = {
  warnings: "WARNINGS",
  suspensions: "SUSPENSIONS",
  bans: "BANS",
  removed: "CONTENT_REMOVED",
  dismissed: "REPORTS_DISMISSED",
  reviewed: "POSTS_REVIEWED",
  crisis: "CRISIS",
  unmasks: "UNMASKS",
};
const GROUP_OF_CODE = Object.fromEntries(Object.entries(LOG_GROUP_CODE).map(([k, c]) => [c, k])) as Record<string, LogActionGroup>;

export function toLogEntry(v: unknown): LogEntry {
  return {
    id: str(v, "code", "reference", "displayId", "id") ?? "",
    action: logActionOf(str(v, "action", "type", "actionType")),
    subject: str(v, "subject", "target.label", "target.name", "member.displayName", "member.name", "targetLabel", "caseCode", "signalCode") ?? "",
    reason: str(v, "reason", "reasonLabel", "why") ?? "",
    outcome: str(v, "outcome", "result", "summary") ?? "",
    moderatorId: staffId(v, ["moderatorId", "adminId", "actorId"], ["moderator", "admin", "actor", "by"]) ?? "",
    at: iso(v, "at", "createdAt", "timestamp"),
    ref: str(v, "ref", "caseCode", "signalCode", "case.code", "signal.code", "postCode", "targetRef"),
    approvedById: staffId(v, ["approvedById"], ["approvedBy"]) ?? undefined,
    note: str(v, "note", "internalNote", "memberMessage", "justification", "message"),
  };
}

export interface LogPage extends PageInfo {
  items: LogEntry[];
  groupCounts: Record<LogActionGroup | "all", number>;
  moderatorCounts: Record<string, number>;
}

export const logListSchema = z.unknown().transform((v): LogPage => {
  const items = rows(v, "entries", "log").map(toLogEntry);
  const info = pageInfo(v, items.length);
  const groups = countsOf(facet(v, "group", "groups", "groupCounts"), (k) => GROUP_OF_CODE[k.toUpperCase()] ?? lower(k) ?? k);
  const admins = facet(v, "admins", "adminCounts", "moderators", "moderatorCounts", "admin");
  if (Array.isArray(admins)) admins.forEach(toModerator);
  const byAdmin = countsOf(admins, (k) => k);
  const all = groups.all ?? Object.entries(groups).reduce((a, [, n]) => a + n, 0);
  return {
    ...info,
    items,
    groupCounts: { ...withAll(groups, Object.keys(LOG_GROUP_CODE) as LogActionGroup[], all || info.totalItems) },
    moderatorCounts: { "": info.totalItems, ...byAdmin },
  };
});

export const logEntrySchema = z.unknown().transform((v) => toLogEntry(body(v)));

/** The log entry an action wrote, when the response carries one (unmask opens it). */
export const actionResultSchema = z.unknown().transform((v): { entryId: string | null } => {
  const b = body(v);
  return { entryId: str(b, "logEntryId", "logId", "entryId", "log.code", "log.id", "logEntry.code", "logEntry.id", "entry.id", "auditLogId") ?? null };
});

/* ---------- Post approval queue (Anonymous tab) ---------- */

export const ANON_REJECT_CODE: Record<AnonRejectReason, string> = {
  selling: "SELF_PROMOTION",
  identifies: "PERSONAL_INFO",
  unkind: "HURTFUL",
  not_anonymous: "OWN_PROFILE",
  off_topic: "OFF_TOPIC",
  other: "OTHER",
};
const REJECT_OF_CODE = Object.fromEntries(Object.entries(ANON_REJECT_CODE).map(([k, c]) => [c, k])) as Record<string, AnonRejectReason>;

export const ANON_FLAG_CODE: Record<AnonFlag, string> = { check: "CHECK_THIS_ONE", spam: "LOOKS_LIKE_SPAM" };

function flagOf(v: string | undefined): AnonFlag | null {
  const u = v?.toUpperCase();
  if (u === "CHECK_THIS_ONE" || u === "CHECK") return "check";
  if (u === "LOOKS_LIKE_SPAM" || u === "SPAM") return "spam";
  return null;
}

function anonStatus(v: string | undefined): AnonPost["status"] {
  const l = lower(v);
  if (l === "approved" || l === "published") return "approved";
  if (l === "rejected") return "rejected";
  return "waiting";
}

function toMark(v: unknown): AnonMark {
  const kind = (str(v, "kind", "type", "severity") ?? "").toLowerCase();
  return {
    kind: /safety|crisis|check|warn/.test(kind) ? "safety" : /spam/.test(kind) ? "spam" : "clear",
    title: str(v, "title", "label", "name") ?? "Automatic check",
    detail: str(v, "detail", "description", "reason", "message") ?? "",
  };
}

export function toAnonPost(v: unknown): AnonPost {
  const flags = rows(v, "flags");
  return {
    id: str(v, "postId", "id") ?? "",
    code: str(v, "code", "reference", "displayId"),
    text: str(v, "body", "content", "text", "post.body", "post.content") ?? "",
    space: str(v, "space.name", "spaceName", "post.space.name") ?? "",
    spaceId: str(v, "space.id", "spaceId", "post.spaceId"),
    submittedAt: iso(v, "submittedAt", "createdAt", "post.createdAt"),
    status: anonStatus(str(v, "status", "reviewStatus", "approvalStatus")),
    flag: flagOf(str(v, "flag", "automaticFlag", "autoFlag")) ?? flagOf(typeof flags[0] === "string" ? flags[0] : str(flags[0], "code", "flag")),
    marks: rows(v, "marks", "checks", "automaticChecks", "autoChecks").map(toMark),
    decidedAt: str(v, "decidedAt", "reviewedAt", "approvedAt", "rejectedAt"),
    decidedById: staffId(v, ["decidedById", "reviewedById"], ["decidedBy", "reviewedBy", "reviewer"]) ?? undefined,
    rejectReason: REJECT_OF_CODE[(str(v, "rejectReason", "rejectionReason", "reason") ?? "").toUpperCase()],
    rejectNote: str(v, "rejectNote", "rejectionNote", "note"),
    resourcesSentAt: str(v, "resourcesSentAt", "supportSentAt"),
    unmasked: bool(v, "unmasked", "isUnmasked") ?? false,
  };
}

export interface ReviewPage extends PageInfo {
  items: AnonPost[];
  scopeCounts: Record<AnonScope, number>;
  spaceCounts: Record<string, number>;
  spaces: { id: string; name: string }[];
  stats: Omit<AnonStats, "promiseHours">;
}

export const reviewListSchema = z.unknown().transform((v): ReviewPage => {
  const items = rows(v, "posts", "queue").map(toAnonPost);
  const info = pageInfo(v, items.length);
  const tabs = countsOf(facet(v, "tabs", "tabCounts", "counts"), (k) => lower(k) ?? k);
  const spaceFacet = facet(v, "spaces", "space", "spaceCounts");
  const spaces = rows(spaceFacet)
    .map((s) => ({ id: str(s, "id", "spaceId") ?? "", name: str(s, "name", "spaceName", "label") ?? "", count: num(s, "count", "total") ?? 0 }))
    .filter((s) => s.id);
  const spaceCounts: Record<string, number> = { "": tabs.waiting ?? info.totalItems };
  for (const s of spaces) spaceCounts[s.id] = s.count;
  const st = at(v, "stats") ?? v;
  return {
    ...info,
    items,
    scopeCounts: { waiting: tabs.waiting ?? 0, approved: tabs.approved ?? 0, rejected: tabs.rejected ?? 0, flagged: tabs.flagged ?? 0 },
    spaceCounts,
    spaces: spaces.map(({ id, name }) => ({ id, name })),
    stats: {
      waiting: num(st, "waiting", "waitingCount") ?? tabs.waiting ?? 0,
      waitingChange: num(st, "waitingChange", "waiting.change") ?? 0,
      oldestMinutes: num(st, "oldestMinutes", "oldestWaitingMinutes", "oldestWaiting.minutes") ?? null,
      approvedThisWeek: num(st, "approvedThisWeek", "approvedWeek", "approved7d") ?? 0,
      approvedChange: num(st, "approvedChange", "approvedThisWeek.change") ?? 0,
      rejectedThisWeek: num(st, "rejectedThisWeek", "rejectedWeek", "rejected7d") ?? 0,
      rejectedChange: num(st, "rejectedChange", "rejectedThisWeek.change") ?? 0,
    },
  };
});

export const reviewPostSchema = z.unknown().transform((raw): Omit<AnonReview, "now"> => {
  const v = body(raw);
  const post = toAnonPost(at(v, "post") ?? v);
  return {
    ...post,
    position: num(v, "position", "queuePosition", "index", "place.position") ?? 0,
    waitingTotal: num(v, "waitingTotal", "queueTotal", "queueLength", "place.total", "total") ?? 0,
    previousId: str(v, "previousId", "prevId", "previous.id", "previousPostId", "navigation.previousId") ?? null,
    nextId: str(v, "nextId", "next.id", "nextPostId", "navigation.nextId") ?? null,
  };
});

/* ---------- Requests ---------- */

export type SuspendDuration = "H24" | "D7" | "D30" | "CUSTOM";

export interface CaseActionBody {
  reason: string;
  memberMessage?: string;
  internalNote?: string;
}

export type UnmaskReasonCode = "RISK_TO_LIFE" | "SERIOUS_HARM_TO_OTHERS" | "CHILD_AT_RISK" | "LEGAL_OBLIGATION";
