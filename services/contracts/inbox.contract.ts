import { z } from "zod";
import type { Inbox, InboxFilter, InboxIcon, InboxItem, InboxKind, SearchGroup, SearchResults, UrgentItem, UrgentKind } from "@/features/account/types";
import { at, body, bool, isObj, num, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/inbox*`, `/admin/urgent` and `/admin/search`. Swagger documents the query
 * parameters but no responses, so each one is read with tolerant normalisers. Tighten these once
 * real payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();

/** The API's tab names. */
export const TAB_CODE: Record<InboxFilter, "all" | "mentions" | "assigned" | "replies"> = { all: "all", mention: "mentions", assigned: "assigned", reply: "replies" };

/** A dashboard link, kept to an in-app path so `router.push` never leaves the panel. */
export function linkOf(o: unknown, fallback = "/"): string {
  const raw = str(o, "link", "href", "url", "path") ?? fallback;
  try {
    const u = new URL(raw, "http://x");
    return u.origin === "http://x" || typeof window === "undefined" || u.origin === window.location.origin ? `${u.pathname}${u.search}${u.hash}` : fallback;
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
  return { items, counts, unread: counts.all, total: num(o, "total", "meta.total") ?? items.length };
});

/** `/admin/inbox`: what is assigned to me and my unread count. */
export const inboxSummarySchema = z.unknown().transform((v) => {
  const o = body(v);
  return {
    unread: num(o, "unread", "unreadCount", "feed.unread", "inbox.unread") ?? 0,
    assigned: num(o, "assigned.total", "assignedCount") ?? rows(o, "cases").length + rows(o, "signals", "crisisSignals").length,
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
