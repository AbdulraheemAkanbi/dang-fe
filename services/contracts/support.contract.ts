import { z } from "zod";
import type {
  Attachment,
  SavedReply,
  SupportAgent,
  SupportStats,
  Ticket,
  TicketList,
  TicketMember,
  TicketMessage,
  TicketOutcome,
  TicketPriority,
  TicketScope,
  TicketStatus,
} from "@/features/communications/types";
import { at, body, bool, countsOf, facet, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/support/*`. Swagger documents the request bodies but no responses, so each
 * one is read with tolerant normalisers into the Support screens' types. Tighten these once real
 * payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();

export const PRIORITY_CODE: Record<TicketPriority, "HIGH" | "NORMAL" | "LOW"> = { high: "HIGH", normal: "NORMAL", low: "LOW" };
export const OUTCOME_CODE: Record<TicketOutcome, "RESOLVED" | "NOT_RESOLVED"> = { fixed: "RESOLVED", not_fixed: "NOT_RESOLVED" };

const priorityOf = (v: string | undefined): TicketPriority => (({ HIGH: "high", LOW: "low" }) as Record<string, TicketPriority>)[(v ?? "").toUpperCase()] ?? "normal";
function statusOf(v: string | undefined): TicketStatus {
  const s = (v ?? "").toUpperCase();
  if (s === "RESOLVED" || s === "CLOSED") return "resolved";
  if (s.startsWith("WAITING")) return "waiting";
  return "open";
}
const outcomeOf = (v: string | undefined): TicketOutcome | undefined => {
  const s = (v ?? "").toUpperCase();
  return s === "RESOLVED" ? "fixed" : s === "NOT_RESOLVED" ? "not_fixed" : undefined;
};

const PLAN_LABEL: Record<string, string> = { FREE: "Free", BABY: "DANG Baby", BOSS: "DANG Boss", LEADER: "DANG Leader", INNER_CIRCLE: "Inner Circle" };
const planLabel = (o: unknown, ...paths: string[]) => {
  const p = str(o, ...paths);
  return p ? (PLAN_LABEL[p.toUpperCase()] ?? p) : "Member";
};

const SOURCE: Record<string, string> = { HELP_CENTRE: "Help Centre", HELP_CENTER: "Help Centre", IN_APP: "In-app chat", APP: "In-app chat", CHAT: "In-app chat", EMAIL: "Email" };

export function toAgent(v: unknown): SupportAgent {
  const id = str(v, "id", "userId", "user.id") ?? "";
  const name = str(v, "displayName", "name", "user.displayName", "user.name") ?? "Staff";
  return {
    id,
    name,
    short: str(v, "firstName") ?? name.split(" ")[0] ?? name,
    avatarUrl: str(v, "avatarUrl", "photoUrl", "user.avatarUrl"),
    role: str(v, "roleLabel", "role", "user.role") ?? "",
    openTickets: num(v, "openTickets", "open", "load", "assignedOpen"),
  };
}

function toAttachment(v: unknown): Attachment {
  const size = num(v, "sizeBytes", "size");
  return {
    id: str(v, "id", "uploadId") ?? "",
    name: str(v, "fileName", "filename", "name", "originalName") ?? "Attachment",
    sizeKb: Math.max(1, Math.round((size ?? 1024) / 1024)),
    url: str(v, "url", "downloadUrl"),
    contentType: str(v, "contentType", "mimeType"),
  };
}

function toMessage(v: unknown): TicketMessage {
  const role = (str(v, "authorType", "senderType", "from", "author.type", "type") ?? "").toUpperCase();
  const internal = bool(v, "internal", "isInternal", "isNote") ?? role === "NOTE";
  const fromStaff = internal || role === "STAFF" || role === "ADMIN" || role === "AGENT" || Boolean(at(v, "staff"));
  return {
    id: str(v, "id") ?? "",
    from: fromStaff ? "admin" : "member",
    authorId: str(v, "authorId", "author.id", "staff.id", "senderId"),
    authorName: str(v, "authorName", "author.displayName", "author.name", "staff.displayName", "staff.name"),
    authorAvatar: str(v, "author.avatarUrl", "staff.avatarUrl"),
    body: str(v, "body", "text", "message") ?? "",
    at: iso(v, "createdAt", "at", "sentAt"),
    internal,
    attachments: rows(v, "attachments").map(toAttachment),
  };
}

function toMember(v: unknown, o: unknown): TicketMember {
  const city = [str(v, "city", "location.city"), str(v, "country", "location.country")].filter(Boolean).join(", ");
  const snap = at(o, "account") ?? at(o, "snapshot") ?? at(o, "accountSnapshot") ?? {};
  const paid = str(snap, "lastPayment.status", "lastPaymentStatus");
  const lastAt = str(snap, "lastPayment.at", "lastPayment.paidAt", "lastPayment.createdAt", "lastPaymentAt");
  const amountMinor = num(snap, "lastPayment.amountMinorUnits", "lastPayment.amount.minorUnits");
  const membership = (str(snap, "membership", "membershipStatus", "subscription.status") ?? "").toUpperCase();
  return {
    id: str(v, "id", "userId"),
    name: str(v, "displayName", "name", "fullName") ?? "Member",
    handle: str(v, "username", "handle"),
    avatarUrl: str(v, "avatarUrl", "photoUrl"),
    planLabel: planLabel(v, "tier", "plan", "membership.tier") === "Member" ? planLabel(snap, "plan", "tier", "subscription.tier") : planLabel(v, "tier", "plan", "membership.tier"),
    memberCode: str(v, "memberNumber", "memberCode", "code"),
    email: str(v, "email") ?? "",
    phone: str(v, "phone", "phoneNumber"),
    location: str(v, "location") ?? (city || undefined),
    streakDays: num(v, "streakDays", "streak", "currentStreak"),
    since: str(v, "joinedAt", "createdAt", "memberSince"),
    membership: membership ? (membership === "ACTIVE" || membership === "TRIALING" ? "active" : "lapsed") : undefined,
    planPrice: str(snap, "planPrice", "price.label"),
    lastPayment: lastAt ? { ok: !paid || /SUCC|PAID|SETTLED/i.test(paid), at: lastAt, amount: amountMinor !== undefined ? amountMinor / 100 : undefined } : undefined,
    renewsAt: str(snap, "renewsAt", "currentPeriodEnd", "subscription.renewsAt"),
    previousTickets: num(snap, "previousTickets", "resolvedTickets", "ticketsResolved") ?? num(o, "member.previousTickets", "previousTickets"),
  };
}

/** Category names seen so far (tickets and facets), so the filter can label ids. */
export const seenCategories = new Map<string, string>();

export function toTicket(v: unknown): Ticket {
  const o = body(v);
  const catId = str(o, "categoryId", "category.id");
  const catName = str(o, "category.name", "categoryName");
  if (catId && catName) seenCategories.set(catId, catName);
  const msgs = rows(o, "messages", "conversation", "thread");
  const notes = rows(o, "notes", "internalNotes").map((n) => ({ ...toMessage(n), from: "admin" as const, internal: true }));
  const messages = [...msgs.map(toMessage), ...notes].sort((a, b) => a.at.localeCompare(b.at));
  const assignee = at(o, "assignee");
  const firstReply = num(o, "firstReplyMinutes");
  const firstReplySec = num(o, "firstReplySeconds");
  return {
    id: str(o, "id") ?? "",
    code: str(o, "code", "reference", "number") ?? str(o, "id")?.slice(0, 8).toUpperCase() ?? "",
    subject: str(o, "subject", "title") ?? "No subject",
    preview: str(o, "preview", "lastMessage.body", "firstMessage.body", "excerpt") ?? messages.find((m) => m.from === "member")?.body ?? "",
    categoryId: str(o, "categoryId", "category.id") ?? "",
    categoryName: str(o, "category.name", "categoryName", "category") ?? "Other",
    priority: priorityOf(str(o, "priority")),
    status: statusOf(str(o, "status")),
    outcome: outcomeOf(str(o, "outcome")),
    overdue: bool(o, "overdue", "isOverdue") ?? false,
    assigneeId: str(o, "assigneeId", "assignee.id") ?? null,
    assignee: isObj(assignee) ? toAgent(assignee) : null,
    member: toMember(at(o, "member") ?? at(o, "user") ?? {}, o),
    source: SOURCE[(str(o, "source", "channel") ?? "").toUpperCase()] ?? str(o, "source") ?? "In-app chat",
    createdAt: iso(o, "createdAt"),
    updatedAt: iso(o, "updatedAt", "lastActivityAt", "createdAt"),
    firstReplyMinutes: firstReply ?? (firstReplySec !== undefined ? Math.round(firstReplySec / 60) : null),
    messages,
  };
}

export const ticketSchema = z.unknown().transform((v) => toTicket(v));

export const ticketListSchema = z.unknown().transform((v): Omit<TicketList, "now"> => {
  const items = rows(v, "items", "data", "tickets").map(toTicket);
  const tabs = countsOf(facet(v, "tabCounts", "tabs", "counts"));
  const scopeCounts = { all: tabs.all ?? 0, unassigned: tabs.unassigned ?? 0, mine: tabs.mine ?? 0, resolved: tabs.resolved ?? 0 } as Record<TicketScope, number>;
  const pri = countsOf(facet(v, "priorityCounts", "priorities"), (k) => k.toLowerCase());
  return {
    items,
    ...pageInfo(v, items.length),
    scopeCounts,
    categoryCounts: (() => {
      const f = facet(v, "categoryCounts", "categories");
      if (Array.isArray(f))
        for (const c of f) {
          const id = str(c, "id", "categoryId");
          const name = str(c, "name");
          if (id && name) seenCategories.set(id, name);
        }
      return countsOf(f, (k) => k);
    })(),
    priorityCounts: { all: pri.all ?? 0, high: pri.high ?? 0, normal: pri.normal ?? 0, low: pri.low ?? 0 },
    assigneeCounts: countsOf(facet(v, "assigneeCounts", "assignees")),
  };
});

/** Durations may come as minutes, seconds, or `{ value, previous }`. */
export const supportStatsSchema = z.unknown().transform((v): SupportStats => {
  const o = body(v);
  const minutes = (key: string) => num(o, `${key}Minutes`, `${key}.minutes`) ?? (num(o, `${key}Seconds`, `${key}.seconds`) ?? NaN) / 60;
  const reply = minutes("averageFirstReply");
  const replyAlt = Number.isFinite(reply) ? reply : minutes("avgFirstReply");
  const prevReply = num(o, "averageFirstReply.previousMinutes", "previousAverageFirstReplyMinutes");
  const delta = (key: string) => num(o, `${key}.change`, `${key}Change`, `${key}.delta`) ?? (() => {
    const cur = num(o, key);
    const prev = num(o, `${key}.previous`, `${key}Previous`, `previous.${key}`);
    return cur !== undefined && prev !== undefined ? cur - prev : 0;
  })();
  const r = Number.isFinite(replyAlt) ? Math.round(replyAlt) : 0;
  return {
    open: num(o, "open", "openTickets") ?? 0,
    openChange: delta("open"),
    unassigned: num(o, "unassigned") ?? 0,
    unassignedChange: delta("unassigned"),
    firstReplyMinutes: r,
    fasterByMinutes: num(o, "averageFirstReply.fasterByMinutes", "firstReplyFasterByMinutes") ?? (prevReply !== undefined ? Math.round(prevReply - r) : 0),
    resolvedThisWeek: num(o, "resolvedThisWeek", "resolved") ?? 0,
    resolvedChange: delta("resolvedThisWeek"),
  };
});

export const agentsSchema = z.unknown().transform((v) => rows(v, "items", "data", "assignees").map(toAgent).filter((a) => a.id));

export const attachmentLinkSchema = z.unknown().transform((v) => {
  const o = body(v);
  return str(o, "url", "downloadUrl", "link") ?? "";
});

export const savedRepliesSchema = z.unknown().transform((v): SavedReply[] =>
  rows(v, "items", "data").map((r) => ({ id: str(r, "id") ?? "", title: str(r, "title") ?? "", body: str(r, "body", "text") ?? "" }))
);
