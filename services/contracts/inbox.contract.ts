import { z } from "zod";
import type { Inbox, InboxFilter, InboxIcon, InboxItem, InboxKind, SearchGroup, SearchResults, UrgentItem, UrgentKind } from "@/features/account/types";
import { at, body, bool, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/inbox*`, `/admin/urgent` and `/admin/search`. Swagger documents the query
 * parameters but no responses, so each one is read with tolerant normalisers. Tighten these once
 * real payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();

/** The API's tab names. */
export const TAB_CODE: Record<InboxFilter, "all" | "mentions" | "assigned" | "replies"> = { all: "all", mention: "mentions", assigned: "assigned", reply: "replies" };

/**
 * The API's links are its own dashboard paths (`/admin/events/:id`, `/admin/spaces/:id`, …, seen
 * live Dec 2026). These map them onto this app's routes; the first match wins. Paths without
 * `/admin` are taken as they are.
 */
const ROUTES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^\/admin\/members\/([^/]+)/, (m) => `/members/${m[1]}`],
  [/^\/admin\/members\/?$/, () => "/members"],
  [/^\/admin\/events\/?/, () => "/events/all"],
  [/^\/admin\/spaces\/([^/]+)/, (m) => `/community/spaces/${m[1]}`],
  [/^\/admin\/spaces\/?$/, () => "/community/spaces"],
  [/^\/admin\/learning\/courses\/([^/]+)/, (m) => `/learning-hub/courses/${m[1]}`],
  [/^\/admin\/learning/, () => "/learning-hub"],
  [/^\/admin\/moderation\/cases\/([^/]+)/, (m) => `/community/moderation/reports/${m[1]}`],
  [/^\/admin\/moderation\/crisis\/([^/]+)/, (m) => `/community/moderation/crisis/${m[1]}`],
  [/^\/admin\/moderation\/crisis/, () => "/community/moderation/crisis"],
  [/^\/admin\/moderation\/review\/([^/]+)/, (m) => `/community/moderation/anonymous/${m[1]}`],
  [/^\/admin\/moderation\/(review|anonymous)/, () => "/community/moderation/anonymous"],
  [/^\/admin\/moderation/, () => "/community/moderation"],
  [/^\/admin\/support\/tickets\/([^/]+)/, (m) => `/communications/support/${m[1]}`],
  [/^\/admin\/support/, () => "/communications/support"],
  [/^\/admin\/announcements/, () => "/communications"],
  [/^\/admin\/help/, () => "/communications/help"],
  [/^\/admin\/payments\/subscribers\/([^/]+)/, (m) => `/payments/subscribers/${m[1]}`],
  [/^\/admin\/payments\/plans\/([^/]+)/, (m) => `/payments/plans/${m[1]}`],
  [/^\/admin\/payments\/transactions/, () => "/payments/transactions"],
  [/^\/admin\/payments/, () => "/payments"],
  [/^\/admin\/directory\/(businesses|verifications)\/([^/]+)/, (m) => `/directory/${m[2]}${m[1] === "verifications" ? "?from=verification" : ""}`],
  [/^\/admin\/directory\/services/, () => "/directory/services"],
  [/^\/admin\/directory/, () => "/directory"],
  [/^\/admin\/content\/([^/]+)/, (m) => `/content/${m[1]}`],
  [/^\/admin\/content/, () => "/content"],
  [/^\/admin\/inner-circle\/meetings/, () => "/community/inner-circle/meetings"],
  [/^\/admin\/inner-circle\/members/, () => "/community/inner-circle/members"],
  [/^\/admin\/inner-circle/, () => "/community/inner-circle"],
  [/^\/admin\/rewards\/challenges/, () => "/leaderboard/challenges"],
  [/^\/admin\/rewards/, () => "/leaderboard"],
  [/^\/admin\/lifestyle/, () => "/commerce/lifestyle"],
  [/^\/admin\/settings\/(admin-users|admins|invites)/, () => "/settings/admins"],
  [/^\/admin\/(settings\/safety|safety)/, () => "/settings/safety"],
  [/^\/admin\/(audit-log|settings\/audit)/, () => "/settings/audit"],
  [/^\/admin\/data/, () => "/settings/data"],
  [/^\/admin\/settings/, () => "/settings"],
  [/^\/admin\/?$/, () => "/dashboard"],
];

export function appPath(path: string): string {
  if (!path.startsWith("/admin")) return path;
  for (const [re, to] of ROUTES) {
    const m = path.match(re);
    if (m) return to(m);
  }
  return "/dashboard";
}

/** A dashboard link, kept to an in-app path so `router.push` never leaves the panel. */
export function linkOf(o: unknown, fallback = "/"): string {
  const raw = str(o, "link", "href", "url", "path") ?? fallback;
  try {
    const u = new URL(raw, "http://x");
    if (u.origin !== "http://x" && typeof window !== "undefined" && u.origin !== window.location.origin) return fallback;
    const mapped = appPath(u.pathname);
    // A mapped path may carry its own query (`?from=verification`); keep the link's otherwise.
    return mapped.includes("?") ? mapped : `${mapped}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}

function kindOf(o: unknown): InboxKind {
  const t = (str(o, "tab", "kind", "type", "category") ?? "").toUpperCase();
  if (t.includes("MENTION")) return "mention";
  if (t.includes("ASSIGN")) return "assigned";
  if (t.includes("REPL")) return "reply";
  return "update";
}

function iconOf(o: unknown, kind: InboxKind): InboxIcon {
  const t = `${str(o, "type", "kind", "subjectType", "entityType", "resourceType") ?? ""} ${str(o, "link", "href") ?? ""}`.toUpperCase();
  if (kind === "mention") return "mention";
  if (t.includes("CRISIS") || t.includes("SIGNAL") || t.includes("REPORT") || t.includes("CASE") || t.includes("MODERATION")) return "report";
  if (t.includes("TICKET") || t.includes("SUPPORT")) return "ticket";
  if (t.includes("INVITE") || t.includes("ADMIN")) return "invite";
  if (t.includes("FLAG")) return "flag";
  return "content";
}

export function toInboxItem(v: unknown): InboxItem {
  const kind = kindOf(v);
  const readAt = str(v, "readAt");
  return {
    id: str(v, "id") ?? "",
    kind,
    area: str(v, "area")?.toUpperCase(),
    icon: iconOf(v, kind),
    title: str(v, "title", "headline", "summary", "text") ?? "",
    detail: str(v, "detail", "body", "excerpt", "description", "subtitle", "preview") ?? "",
    at: iso(v, "createdAt", "at", "occurredAt", "updatedAt"),
    read: bool(v, "read", "isRead") ?? Boolean(readAt),
    href: linkOf(v),
  };
}

export const feedSchema = z.unknown().transform((v): Omit<Inbox, "now"> => {
  const o = body(v);
  const items = rows(v, "items", "data").map(toInboxItem);
  const tabs = at(o, "tabs");
  const unreadOf = (code: string) => {
    const t = isObj(tabs) ? tabs[code] : undefined;
    return (isObj(t) ? num(t, "unread", "unreadCount") : undefined) ?? (code === "all" ? num(o, "unread", "unreadCount") : undefined);
  };
  const counts = {} as Inbox["counts"];
  for (const [f, code] of Object.entries(TAB_CODE) as [InboxFilter, string][]) counts[f] = unreadOf(code) ?? items.filter((i) => !i.read && (f === "all" || i.kind === f)).length;
  const p = pageInfo(o, items.length);
  const tabUnread: Record<string, number> = {};
  if (isObj(tabs)) for (const [code, t] of Object.entries(tabs)) tabUnread[code] = (isObj(t) ? num(t, "unread", "unreadCount") : num(tabs, code)) ?? 0;
  return { items, counts, unread: counts.all, total: p.totalItems, page: p.page, totalPages: p.totalPages, tabUnread };
});

/** `/admin/inbox`: what is assigned to me and my unread count. */
export const inboxSummarySchema = z.unknown().transform((v) => {
  const o = body(v);
  return {
    unread: num(o, "unreadNotifications", "unread", "unreadCount", "feed.unread", "inbox.unread") ?? 0,
    assigned: num(o, "assigned.total", "assignedCount") ?? rows(o, "assignedCases", "cases").length + rows(o, "assignedSignals", "signals", "crisisSignals").length,
  };
});

function urgentKind(o: unknown): UrgentKind {
  const t = (str(o, "type", "kind", "category") ?? "").toUpperCase();
  if (t.includes("CRISIS") || t.includes("SIGNAL")) return "crisis";
  if (t.includes("STRIKE")) return "strike";
  return "promise";
}

const URGENT_FALLBACK: Record<string, string> = { crisis: "/community/moderation/crisis", promise: "/communications/support" };

/** A flat list, or groups (`crisis`, `anonymous`, `tickets`) of rows. */
export const urgentSchema = z.unknown().transform((v): UrgentItem[] => {
  const o = body(v);
  const flat = rows(v, "items", "data");
  const grouped: unknown[] = flat.length
    ? flat
    : (
        [
          ["crisis", ["crisis", "crisisSignals", "signals"]],
          ["anonymous", ["anonymous", "anonymousPosts", "posts"]],
          ["ticket", ["tickets", "supportTickets", "support"]],
        ] as const
      ).flatMap(([type, keys]) => rows(o, ...keys).map((r) => (isObj(r) ? { type, ...r } : r)));
  return grouped.map((u, i) => {
    const kind = urgentKind(u);
    const type = (str(u, "type") ?? "").toLowerCase();
    const code = str(u, "code", "reference");
    return {
      id: str(u, "id") ?? `${i}`,
      kind,
      title: str(u, "title", "summary", "subject", "headline") ?? (code ? `${code}` : "Needs a person"),
      detail: str(u, "detail", "description", "reason", "waiting", "spaceName", "space.name") ?? (code && str(u, "title", "subject") ? code : ""),
      href: linkOf(u, type === "anonymous" ? "/community/moderation/anonymous" : (URGENT_FALLBACK[kind] ?? "/")),
    };
  });
});

/* ---------------------------------------------------------------- Search */

const GROUP_LABEL: Record<string, string> = {
  members: "Members",
  content: "Content",
  events: "Events",
  courses: "Courses",
  directory: "Directory",
  spaces: "Spaces",
  reports: "Reports",
  crisis: "Crisis signals",
  crisisSignals: "Crisis signals",
  signals: "Crisis signals",
  tickets: "Support tickets",
  supportTickets: "Support tickets",
};

/** `{ groups: { members: [...] } }`, `{ members: [...] }` or `{ groups: [{ group, items }] }`, plus `redirect` for exact codes. */
export const searchSchema = z.unknown().transform((v): SearchResults => {
  const o = body(v);
  const g = at(o, "groups") ?? at(o, "results") ?? o;
  const pairs: [string, unknown[]][] = Array.isArray(g)
    ? g.map((x) => [str(x, "group", "key", "type", "name") ?? "results", rows(x, "items", "results")])
    : isObj(g)
      ? Object.entries(g).filter(([, list]) => Array.isArray(list)).map(([k, list]) => [k, list as unknown[]])
      : [];
  const groups: SearchGroup[] = pairs
    .map(([key, list]) => ({
      key,
      label: GROUP_LABEL[key] ?? key.charAt(0).toUpperCase() + key.slice(1),
      items: list.map((it, i) => ({
        id: str(it, "id") ?? `${key}-${i}`,
        title: str(it, "title", "name", "displayName", "subject", "code") ?? "",
        detail: str(it, "subtitle", "detail", "description", "code", "username", "email") ?? "",
        href: linkOf(it),
      })),
    }))
    .filter((grp) => grp.items.length > 0);
  const jump = str(o, "redirect", "jumpTo", "link", "match.link");
  return { groups, jumpTo: jump ? linkOf({ link: jump }) : undefined };
});

/** Notifications settings: one switch per activity area. Areas the role doesn't get are left out. */
export const PREFERENCE_AREAS = ["members", "payments", "learning", "spaces", "events"] as const;
export type PreferenceArea = (typeof PREFERENCE_AREAS)[number];
export type InboxPreferences = Partial<Record<PreferenceArea, boolean>>;

export const inboxPreferencesSchema = z.unknown().transform((v): InboxPreferences => {
  const o = isObj(v) && isObj(v.data) ? v.data : v;
  const out: InboxPreferences = {};
  if (isObj(o)) for (const k of PREFERENCE_AREAS) if (typeof o[k] === "boolean") out[k] = o[k];
  return out;
});
