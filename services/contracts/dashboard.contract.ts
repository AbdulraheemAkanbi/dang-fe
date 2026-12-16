import { z } from "zod";
import type {
  ActiveSpace,
  Activity,
  ActivityKind,
  AttentionItem,
  CalendarEvent,
  DashboardMember,
  DashboardMemberList,
  GrowthPoint,
  Kpi,
  KpiId,
  MemberPlan,
} from "@/features/dashboard/types";
import { at, body, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/dashboard/*` and the members table's `/admin/members`. Swagger documents
 * the query parameters but no responses, so each one is read with tolerant normalisers. Tighten
 * these once real payloads have been seen.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();
/** Money arrives in minor units when the key says so; otherwise as major units. */
const money = (o: unknown, minorPaths: string[], majorPaths: string[]) => {
  const minor = num(o, ...minorPaths);
  return minor !== undefined ? minor / 100 : num(o, ...majorPaths);
};

/* ---------------------------------------------------------------- KPIs */

const KPI_META: Record<KpiId, { label: string; tone: Kpi["tone"]; keys: string[] }> = {
  "total-members": { label: "Total Members", tone: "blue", keys: ["totalMembers", "members.total", "total"] },
  "new-members": { label: "New Members", tone: "blue", keys: ["newMembers", "members.new", "signups", "new"] },
  "active-members": { label: "Active Members", tone: "orange", keys: ["activeMembers", "members.active", "active"] },
  engagement: { label: "Community Engagement", tone: "purple", keys: ["communityEngagement", "engagement", "engagements"] },
  revenue: { label: "Subscription Revenue", tone: "pink", keys: ["subscriptionRevenue", "revenue"] },
};

/** One KPI block: either `{ value, previous, changePercent }` or a bare number. */
function kpiOf(root: unknown, id: KpiId): Kpi | null {
  const meta = KPI_META[id];
  const key = meta.keys.find((k) => at(root, k) !== undefined);
  if (!key) return null;
  const node = at(root, key);
  const isMoney = id === "revenue";
  const value = isObj(node)
    ? (isMoney ? money(node, ["valueMinorUnits", "amountMinorUnits", "currentMinorUnits", "minorUnits"], ["value", "current", "amount", "total"]) : num(node, "value", "current", "count", "total"))
    : num(root, key);
  const previous = isObj(node)
    ? (isMoney ? money(node, ["previousMinorUnits", "previous.minorUnits"], ["previous", "prev", "previousValue"]) : num(node, "previous", "prev", "previousValue"))
    : undefined;
  const v = value ?? 0;
  let change = isObj(node) ? num(node, "changePercent", "change", "delta", "deltaPercent", "pctChange") : undefined;
  if (change === undefined && previous !== undefined) change = previous === 0 ? (v > 0 ? 100 : 0) : ((v - previous) / previous) * 100;
  const trend = isObj(node) ? rows(node, "trend", "series", "points").map((p) => (typeof p === "number" ? p : (num(p, "value", "count") ?? 0))) : [];
  return { id, label: meta.label, value: v, changePercent: Math.round((change ?? 0) * 10) / 10, tone: meta.tone, trend };
}

export const kpisSchema = z.unknown().transform((v) => {
  const o = body(v);
  const root = isObj(o.kpis) ? o.kpis : o;
  const all = (Object.keys(KPI_META) as KpiId[]).map((id) => kpiOf(root, id)).filter((k): k is Kpi => k !== null);
  return { kpis: all, currency: str(o, "currency") ?? "NGN" };
});

/* ---------------------------------------------------------- Needs attention */

const ATTENTION: { id: AttentionItem["id"]; keys: string[]; label: string; caption: string; href: string }[] = [
  { id: "anonymous-posts", keys: ["anonymousPosts", "anonymousAwaitingReview", "anonymous", "anonymousPending"], label: "Anonymous posts", caption: "Awaiting review", href: "/community/moderation" },
  { id: "reported-content", keys: ["openReports", "reports", "reportedContent"], label: "Reported Content", caption: "Require attention", href: "/community/moderation" },
  { id: "expiring-subscriptions", keys: ["expiringSubscriptions", "expiring"], label: "Expiring Subscriptions", caption: "In the next 7 days", href: "/payments" },
  { id: "crisis-signals", keys: ["crisisSignals", "crisis", "openCrisisSignals"], label: "Crisis signals", caption: "Check on these members", href: "/community/moderation" },
  { id: "failed-payments", keys: ["failedPayments", "pastDue", "failed"], label: "Failed payments", caption: "Past due", href: "/payments" },
];

/** Moderators never get the subscription and payment counts, so those cards drop out for them. */
export const attentionSchema = z.unknown().transform((v): AttentionItem[] => {
  const o = body(v);
  return ATTENTION.flatMap((a) => {
    const key = a.keys.find((k) => at(o, k) !== undefined);
    if (!key) return [];
    const count = num(o, key, `${key}.count`, `${key}.total`) ?? rows(o, key).length;
    return [{ id: a.id, count, label: a.label, caption: a.caption, href: a.href }];
  });
});

/* ---------------------------------------------------------------- Growth */

export const growthSchema = z.unknown().transform((v): GrowthPoint[] => {
  const o = body(v);
  const list = rows(v, "months", "series", "points", "data", "items");
  return (list.length ? list : rows(o, "months", "series")).map((p, i) => {
    const m = str(p, "month", "label", "period");
    const idx = m && /^\d{4}-\d{2}/.test(m) ? Number(m.slice(5, 7)) - 1 : (num(p, "month") ?? i + 1) - 1;
    return {
      label: MONTHS[idx] ?? m ?? String(i + 1),
      signups: num(p, "signups", "signUps", "newMembers", "new") ?? 0,
      total: num(p, "totalMembers", "total", "members") ?? 0,
      active: num(p, "activeMembers", "active") ?? 0,
      engagements: num(p, "engagements", "engagement") ?? 0,
      content: num(p, "content", "contentPublished", "posts") ?? 0,
      revenue: money(p, ["revenueMinorUnits", "revenue.minorUnits"], ["revenue"]) ?? 0,
    };
  });
});

/* ---------------------------------------------------------------- Calendar */

const toCalendarEvent = (e: unknown): CalendarEvent => ({
  id: str(e, "id") ?? "",
  title: str(e, "title", "name") ?? "Untitled event",
  startsAt: iso(e, "startsAt", "startAt", "scheduledAt"),
  hosts: rows(e, "speakers", "hosts", "cohosts")
    .map((h) => ({ name: str(h, "name", "displayName", "user.displayName") ?? "", avatarUrl: str(h, "avatarUrl", "photoUrl", "user.avatarUrl") }))
    .filter((h) => h.name),
});

export const calendarSchema = z.unknown().transform((v) => rows(v, "events", "items", "data").map(toCalendarEvent));

export const startingSoonSchema = calendarSchema;

/* ---------------------------------------------------------------- Activity */

function activityKind(type: string): ActivityKind {
  const t = type.toUpperCase();
  if (t.includes("COURSE")) return "course";
  if (t.includes("REPL") || t.includes("DISCUSS") || t.includes("COMMENT")) return "discussion";
  if (t.includes("JOIN") || t.includes("MEMBER")) return "members";
  if (t.includes("EVENT")) return "event";
  return "content";
}

const AREA: Record<ActivityKind, string> = { course: "Courses", discussion: "Spaces", members: "Spaces", event: "Events", content: "Content" };

export const activitySchema = z.unknown().transform((v): Activity[] =>
  rows(v, "items", "activities", "data").map((a, i) => {
    const kind = activityKind(str(a, "type", "kind", "action") ?? "");
    return {
      id: str(a, "id") ?? `${i}`,
      kind,
      title: str(a, "title", "message", "text", "summary", "description") ?? "",
      area: str(a, "area", "module", "spaceName", "space.name", "source") ?? AREA[kind],
      createdAt: iso(a, "createdAt", "at", "occurredAt", "timestamp", "date"),
    };
  })
);

/* ---------------------------------------------------------------- Top spaces */

export const topSpacesSchema = z.unknown().transform((v): ActiveSpace[] =>
  rows(v, "spaces", "items", "data").map((s, i) => {
    const pct = num(s, "engagementPercent", "engagement", "activityPercent", "activity") ?? 0;
    return {
      id: str(s, "id", "spaceId") ?? `${i}`,
      name: str(s, "name", "title") ?? "Space",
      members: num(s, "members", "memberCount", "membersCount", "_count.members") ?? 0,
      activity: Math.max(0, Math.min(100, Math.round(pct <= 1 && pct > 0 ? pct * 100 : pct))),
      coverUrl: str(s, "coverUrl", "cover.url", "coverImageUrl", "imageUrl") ?? "",
      recentAvatars: rows(s, "recentAvatars", "avatars", "recentMembers")
        .map((a) => (typeof a === "string" ? a : str(a, "avatarUrl", "photoUrl")))
        .filter((a): a is string => Boolean(a)),
    };
  })
);

/* ---------------------------------------------------------------- Members table */

const PLAN: Record<string, MemberPlan> = { FREE: "Free", BABY: "DANG Baby", BOSS: "DANG Boss", LEADER: "DANG Leader", INNER_CIRCLE: "Inner Circle" };

const toMember = (m: unknown): DashboardMember => {
  const name = str(m, "displayName", "name", "fullName") ?? ([str(m, "firstName"), str(m, "lastName")].filter(Boolean).join(" ") || "Member");
  const handle = str(m, "username", "handle");
  const pct = num(m, "engagementPercent", "engagement", "engagementScore") ?? 0;
  const status = (str(m, "status") ?? "").toLowerCase();
  return {
    id: str(m, "id", "userId") ?? "",
    memberId: str(m, "memberNumber", "memberId", "memberCode", "code") ?? "—",
    name,
    handle: handle ? (handle.startsWith("@") ? handle : `@${handle}`) : "",
    avatarUrl: str(m, "avatarUrl", "photoUrl", "profile.avatarUrl"),
    joinedAt: iso(m, "joinedAt", "createdAt"),
    engagement: Math.max(0, Math.min(100, Math.round(pct <= 1 && pct > 0 ? pct * 100 : pct))),
    lastActiveAt: iso(m, "lastActiveAt", "lastSeenAt", "lastLoginAt"),
    plan: PLAN[(str(m, "tier", "plan", "subscription.tier", "membership.tier") ?? "FREE").toUpperCase()] ?? "Free",
    status: status === "active" ? "active" : status === "suspended" ? "suspended" : status === "banned" ? "banned" : "inactive",
  };
};

export const memberListSchema = z.unknown().transform((v): DashboardMemberList => {
  const items = rows(v, "items", "data", "members").map(toMember);
  const p = pageInfo(v, items.length);
  return { items, ...p };
});
