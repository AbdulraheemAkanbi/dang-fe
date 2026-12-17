import { z } from "zod";
import type {
  AccessRuleId,
  AuditEvent,
  BillingInterval,
  Customer,
  PayCurrency,
  PlanChangeResult,
  PlanDetail,
  PlanPrice,
  PlanRow,
  PlanStats,
  PlanStatus,
  PlanTier,
  Provider,
  Refund,
  RevenueOverview,
  RevenuePoint,
  RevenueSource,
  SourceBreakdown,
  SubscriberStats,
  Subscription,
  SubscriptionDetail,
  SubscriptionStatus,
  TimelineEvent,
  Transaction,
  TransactionStatus,
} from "@/features/payments/types";
import { at, body, bool, isObj, num, pageInfo, rows, str, type PageInfo } from "./moderation.contract";

/**
 * Shapes for `/admin/payments/*`. Swagger documents the request bodies but no responses, so each
 * one is read with tolerant normalisers into the Payments screens' types. Amounts arrive in minor
 * units (kobo, pence, cents) and are shown in major units. Tighten these once real payloads are seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();
const minor = (n: number | undefined) => (n === undefined ? undefined : n / 100);

/** An amount in major units: `amountMinorUnits`, `{ amountMinorUnits }` objects, or a plain `amount`. */
function money(o: unknown, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = at(o, k);
    if (isObj(v)) {
      const m = num(v, "amountMinorUnits", "minorUnits", "minor");
      if (m !== undefined) return m / 100;
      const a = num(v, "amount", "value", "total");
      if (a !== undefined) return a;
      continue;
    }
    const m = num(o, `${k}MinorUnits`);
    if (m !== undefined) return m / 100;
    if (k.endsWith("MinorUnits")) {
      const x = num(o, k);
      if (x !== undefined) return x / 100;
      continue;
    }
    // The API names minor-unit fields `…MinorUnits`; a bare number is taken as major units.
    const plain = num(o, k);
    if (plain !== undefined) return plain;
  }
  return undefined;
}

export const currencyOf = (v: string | undefined): PayCurrency => {
  const c = (v ?? "").toUpperCase();
  return c === "GBP" || c === "USD" || c === "EUR" ? c : "NGN";
};

/** `{ NGN: 123 }`, `[{ currency, amountMinorUnits }]` → major units per currency. */
export function perCurrency(v: unknown): Partial<Record<PayCurrency, number>> {
  const out: Partial<Record<PayCurrency, number>> = {};
  if (Array.isArray(v)) {
    for (const e of v) {
      const c = str(e, "currency");
      if (!c) continue;
      const amount = num(e, "amountMinorUnits", "successfulMinorUnits", "totalMinorUnits", "mrrMinorUnits", "minorUnits");
      const n = amount !== undefined ? amount / 100 : (num(e, "count", "amount", "total") ?? 0);
      out[currencyOf(c)] = (out[currencyOf(c)] ?? 0) + n;
    }
  } else if (isObj(v)) {
    for (const [k, x] of Object.entries(v)) {
      const c = k.toUpperCase();
      if (!["NGN", "GBP", "USD", "EUR"].includes(c)) continue;
      const amount = typeof x === "number" ? x : (num(x, "amountMinorUnits", "minorUnits") ?? num(x, "count", "amount"));
      if (amount !== undefined) out[c as PayCurrency] = amount;
    }
  }
  return out;
}

/** Per-currency counts (not money): `{ NGN: 12 }` or `[{ currency, count }]`. */
function countsPerCurrency(v: unknown): Partial<Record<PayCurrency, number>> {
  const out: Partial<Record<PayCurrency, number>> = {};
  if (Array.isArray(v)) {
    for (const e of v) {
      const c = str(e, "currency");
      const n = num(e, "count", "total", "subscribers");
      if (c && n !== undefined) out[currencyOf(c)] = n;
    }
  } else if (isObj(v)) {
    for (const [k, x] of Object.entries(v)) {
      const n = typeof x === "number" ? x : num(x, "count", "total");
      if (["NGN", "GBP", "USD", "EUR"].includes(k.toUpperCase()) && n !== undefined) out[k.toUpperCase() as PayCurrency] = n;
    }
  }
  return out;
}

const PROVIDERS: Record<string, Provider> = { PAYSTACK: "paystack", FLUTTERWAVE: "flutterwave", STRIPE: "stripe" };
const providerOf = (v: string | undefined): Provider => PROVIDERS[(v ?? "").toUpperCase()] ?? "paystack";
export const PROVIDER_CODE: Record<Provider, string> = { paystack: "PAYSTACK", flutterwave: "FLUTTERWAVE", stripe: "STRIPE" };

const SOURCES: Record<string, RevenueSource> = { MEMBERSHIP: "membership", SUBSCRIPTION: "membership", EVENT_TICKET: "event", EVENT: "event", COURSE: "course", OTHER: "other" };
const sourceOf = (v: string | undefined): RevenueSource => SOURCES[(v ?? "").toUpperCase()] ?? "other";
export const SOURCE_CODE: Record<RevenueSource, string> = { membership: "MEMBERSHIP", event: "EVENT_TICKET", course: "COURSE", other: "OTHER" };

function txStatusOf(v: string | undefined): TransactionStatus {
  const s = (v ?? "").toUpperCase();
  if (s === "SUCCESS" || s === "SUCCESSFUL" || s === "PAID" || s === "COMPLETED") return "successful";
  if (s === "FAILED" || s === "ABANDONED" || s === "DECLINED") return "failed";
  if (s.startsWith("REFUND") || s === "PARTIALLY_REFUNDED") return "refunded";
  return "pending";
}
export const TX_STATUS_CODE: Record<TransactionStatus, string> = { successful: "SUCCESS", pending: "PENDING", failed: "FAILED", refunded: "REFUNDED" };

const CYCLE: Record<string, BillingInterval> = { MONTHLY: "monthly", MONTH: "monthly", ANNUAL: "annual", YEARLY: "annual", YEAR: "annual" };
const cycleOf = (v: string | undefined): BillingInterval => CYCLE[(v ?? "").toUpperCase()] ?? "monthly";
export const CYCLE_CODE: Record<BillingInterval, "MONTHLY" | "ANNUAL"> = { monthly: "MONTHLY", annual: "ANNUAL" };

function subStatusOf(v: string | undefined, o: unknown): SubscriptionStatus {
  const s = (v ?? "").toUpperCase();
  if (s === "SCHEDULED_CANCEL" || ((s === "ACTIVE" || s === "") && (bool(o, "cancelAtPeriodEnd") || str(o, "cancelAt", "scheduledCancelAt")))) return "scheduled_cancel";
  if (s === "PAST_DUE" || s === "GRACE") return "past_due";
  if (s === "PAUSED") return "paused";
  if (s === "EXPIRED") return "expired";
  if (s === "CANCELED" || s === "CANCELLED") return "cancelled";
  return "active";
}
export const SUB_STATUS_CODE: Record<SubscriptionStatus, string> = {
  active: "active",
  past_due: "past_due",
  paused: "paused",
  scheduled_cancel: "scheduled_cancel",
  expired: "expired",
  cancelled: "canceled",
};

const TIERS: Record<string, PlanTier> = { BABY: "baby", BOSS: "boss", LEADER: "leader" };
const tierOf = (v: string | undefined): PlanTier => TIERS[(v ?? "").toUpperCase()] ?? "baby";
export const TIER_CODE: Record<PlanTier, "BABY" | "BOSS" | "LEADER"> = { baby: "BABY", boss: "BOSS", leader: "LEADER" };

function planStatusOf(v: unknown): PlanStatus {
  const s = (str(v, "status", "state") ?? "").toLowerCase();
  if (s === "draft") return "draft";
  if (s === "inactive" || s === "deactivated" || bool(v, "isActive", "active") === false) return "inactive";
  if (s === "active" || s === "published") return "active";
  return str(v, "publishedAt") ? "active" : "draft";
}

/* ---------------- People ---------------- */

function toCustomer(v: unknown, o?: unknown): Customer {
  const u = at(v, "member") ?? at(v, "user") ?? at(v, "customer") ?? at(o, "member") ?? {};
  return {
    memberId: str(u, "id", "userId", "memberId") ?? str(v, "userId", "memberId") ?? "",
    name: str(u, "displayName", "name", "fullName") ?? str(v, "customerName", "memberName", "name") ?? "Member",
    email: str(u, "email") ?? str(v, "customerEmail", "email") ?? "",
    avatarUrl: str(u, "avatarUrl", "photoUrl"),
  };
}

/* ---------------- Transactions ---------------- */

function toRefund(v: unknown, i: number): Refund {
  const s = (str(v, "status", "state") ?? "").toUpperCase();
  return {
    id: str(v, "id") ?? String(i),
    amount: money(v, "amount") ?? 0,
    reason: str(v, "reason", "note") ?? "",
    state: s === "CHECKING" || s === "PENDING" || s === "UNKNOWN" ? "checking" : s === "FAILED" ? "failed" : s === "NOT_SENT" || s === "RELEASED" ? "not_sent" : "sent",
    recorded: bool(v, "recorded", "refundRecorded") ?? true,
    at: iso(v, "createdAt", "at", "sentAt"),
    by: str(v, "by.displayName", "by.name", "staff.displayName", "staff.name", "createdBy.name"),
  };
}

const ITEM_DETAIL: Record<RevenueSource, string> = { membership: "Membership", course: "Course", event: "Ticket", other: "Payment" };

export function toTransaction(v: unknown): Transaction {
  const source = sourceOf(str(v, "source", "type", "purpose"));
  const cycle = str(v, "billingCycle", "interval", "item.billingCycle", "subscription.billingCycle");
  const brand = str(v, "card.brand", "cardBrand", "method.brand");
  const last4 = str(v, "card.last4", "cardLast4", "last4", "method.last4");
  const channel = str(v, "method", "channel", "paymentMethod", "method.type");
  const method = last4 ? `${brand ? `${brand[0]!.toUpperCase()}${brand.slice(1).toLowerCase()}` : "Card"} •••• ${last4}` : channel ? channel.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : "—";
  const refunds = rows(at(v, "refunds") ?? []).map(toRefund);
  return {
    id: str(v, "id") ?? "",
    reference: str(v, "reference", "code", "ref") ?? str(v, "id") ?? "",
    providerReference: str(v, "providerReference", "providerRef", "gatewayReference"),
    customer: toCustomer(v),
    source,
    item: str(v, "itemName", "item.name", "item.title", "description", "plan.title", "plan.name", "event.title", "course.title", "title") ?? ITEM_DETAIL[source],
    itemDetail: cycle ? (cycleOf(cycle) === "monthly" ? "Monthly" : "Annual") : (str(v, "itemDetail", "item.detail", "ticketType", "quantityLabel") ?? ITEM_DETAIL[source]),
    amount: money(v, "amount") ?? 0,
    currency: currencyOf(str(v, "currency")),
    provider: providerOf(str(v, "provider", "gateway")),
    method,
    paidAt: iso(v, "paidAt", "attemptedAt", "createdAt"),
    status: txStatusOf(str(v, "status")),
    failureReason: str(v, "failureReason", "failureMessage", "gatewayResponse"),
    fee: money(v, "fee", "providerFee", "fees"),
    subscriptionId: str(v, "subscriptionId", "subscription.id"),
    refundable: money(v, "refundable"),
    refunds,
    refundNeedsChecking: bool(v, "refundNeedsChecking") ?? refunds.some((r) => r.state === "checking"),
  };
}

export interface TransactionList extends PageInfo {
  items: Transaction[];
  totals: Partial<Record<PayCurrency, number>>;
}

export const transactionListSchema = z.unknown().transform((raw): TransactionList => {
  const v = body(raw);
  const items = rows(raw).map(toTransaction);
  return { items, ...pageInfo(v, items.length), totals: perCurrency(at(v, "totals") ?? at(v, "successfulTotals") ?? at(v, "summary.totals") ?? []) };
});

export const transactionSchema = z.unknown().transform((raw) => toTransaction(body(raw)));

/* ---------------- Overview ---------------- */

const trendOf = (o: unknown, key: string, periodLabel: string) => {
  const p = num(o, `${key}.changePercent`, `${key}.deltaPercent`, `${key}ChangePercent`, `changes.${key}`);
  return p === undefined ? undefined : { changePercent: Math.round(p * 10) / 10, periodLabel };
};

const dayLabel = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export const overviewSchema = z.unknown().transform((raw): RevenueOverview => {
  const v = body(raw);
  const currency = currencyOf(str(v, "currency"));
  const period = str(v, "comparisonLabel", "periodLabel") ?? "vs previous period";
  const trend = rows(at(v, "trend") ?? at(v, "daily") ?? at(v, "series") ?? []).map((d): RevenuePoint => {
    const date = str(d, "date", "day") ?? "";
    const bySource = at(d, "bySource") ?? at(d, "sources") ?? d;
    const pick = (s: RevenueSource) => money(bySource, SOURCE_CODE[s], SOURCE_CODE[s].toLowerCase(), s, s === "event" ? "eventTicket" : s) ?? 0;
    const membership = pick("membership");
    const course = pick("course");
    const event = pick("event");
    const other = pick("other");
    return { date, label: dayLabel(date), membership, course, event, other, total: money(d, "total", "amount") ?? membership + course + event + other };
  });
  const srcRaw = at(v, "bySource") ?? at(v, "sources") ?? [];
  let sources: SourceBreakdown[] = Array.isArray(srcRaw)
    ? srcRaw.map((s) => ({ source: sourceOf(str(s, "source", "key")), amount: money(s, "amount", "total") ?? 0, count: num(s, "count", "payments") ?? 0, share: num(s, "share", "sharePercent", "percent") ?? 0 }))
    : isObj(srcRaw)
      ? Object.entries(srcRaw).map(([k, s]) => ({ source: sourceOf(k), amount: (isObj(s) ? money(s, "amount", "total") : typeof s === "number" ? s / 100 : 0) ?? 0, count: num(s, "count") ?? 0, share: num(s, "share", "sharePercent") ?? 0 }))
      : [];
  if (!sources.length && trend.length) {
    sources = (["membership", "course", "event", "other"] as const).map((s) => ({ source: s, amount: trend.reduce((n, d) => n + d[s], 0), count: 0, share: 0 }));
  }
  const total = sources.reduce((n, s) => n + s.amount, 0);
  sources = sources.map((s) => ({ ...s, share: s.share || (total ? Math.round((s.amount / total) * 100) : 0) })).filter((s) => s.source !== "other" || s.amount > 0);
  const failedChange = num(v, "failed.change", "failed.delta", "failedChange", "failedPayments.change");
  return {
    currency,
    kpis: {
      gross: money(v, "gross", "grossRevenue", "grossMinorUnits") ?? 0,
      grossTrend: trendOf(v, "gross", period) ?? trendOf(v, "grossRevenue", period),
      net: money(v, "net", "netRevenue", "netCollected", "netMinorUnits") ?? 0,
      netTrend: trendOf(v, "net", period) ?? trendOf(v, "netRevenue", period),
      successful: num(v, "successful", "successfulPayments", "successfulCount", "successful.count") ?? 0,
      successfulTrend: trendOf(v, "successful", period) ?? trendOf(v, "successfulPayments", period),
      failed: num(v, "failed", "failedPayments", "failedCount", "failed.count") ?? 0,
      failedTrend: failedChange === undefined ? undefined : { change: failedChange, periodLabel: period },
    },
    trend,
    sources,
    refunds: money(v, "refunds", "refunded", "refundsMinorUnits"),
    fees: money(v, "fees", "providerFees", "feesMinorUnits"),
    recent: rows(at(v, "recent") ?? at(v, "recentTransactions") ?? []).map(toTransaction),
  };
});

/* ---------------- Plans ---------------- */

const ACCESS_KEYS: [AccessRuleId, string][] = [
  ["community", "accessCommunity"],
  ["live", "accessLiveSessions"],
  ["leaderboard", "accessLeaderboard"],
  ["inner_circle", "accessInnerCircle"],
];
export const ACCESS_FIELD: Record<AccessRuleId, string> = Object.fromEntries(ACCESS_KEYS) as Record<AccessRuleId, string>;

function toAudit(v: unknown, i: number): AuditEvent {
  const action = (str(v, "action", "kind", "type") ?? "").toUpperCase();
  const kind: AuditEvent["kind"] = action.includes("PRICE")
    ? "price"
    : action.includes("BENEFIT")
      ? "benefit"
      : action.includes("PUBLISH")
        ? "published"
        : action.includes("CREATE")
          ? "created"
          : action.includes("ACTIVATE") || action.includes("STATUS")
            ? "status"
            : "updated";
  return {
    id: str(v, "id") ?? String(i),
    kind,
    title: str(v, "title", "summary", "label") ?? action.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()),
    detail: str(v, "detail", "description", "change", "note") ?? "",
    actor: str(v, "actor.displayName", "actor.name", "by.displayName", "by.name", "actorName", "adminName") ?? "DANG team",
    at: iso(v, "at", "createdAt"),
  };
}

function toPrices(v: unknown): PlanPrice[] {
  return rows(at(v, "prices") ?? []).map((p) => ({
    cycle: cycleOf(str(p, "billingCycle", "interval", "cycle")),
    currency: currencyOf(str(p, "currency")),
    amount: money(p, "amount") ?? 0,
  }));
}

export function toPlan(v: unknown): PlanRow {
  const prices = toPrices(v);
  const currency: PayCurrency = prices.some((p) => p.currency === "NGN") ? "NGN" : (prices[0]?.currency ?? "NGN");
  const priceFor = (cycle: BillingInterval) => prices.find((p) => p.currency === currency && p.cycle === cycle)?.amount;
  const tier = tierOf(str(v, "tier", "accessLevel"));
  const subscriberCount = num(v, "subscriberCount", "subscribers", "activeSubscribers", "_count.subscriptions") ?? 0;
  const access = ACCESS_KEYS.filter(([, k]) => bool(v, k, `access.${k.replace("access", "").toLowerCase()}`)).map(([id]) => id);
  return {
    id: str(v, "id") ?? "",
    name: str(v, "title", "name") ?? "Plan",
    description: str(v, "description") ?? "",
    identifier: str(v, "code", "identifier", "slug") ?? "",
    tier,
    iconUrl: str(v, "iconUrl", "icon.url", "iconImageUrl", "imageUrl", "icon"),
    tone: tier === "leader" ? "gold" : "brand",
    prices,
    currency,
    monthlyPrice: priceFor("monthly"),
    annualPrice: priceFor("annual"),
    status: planStatusOf(v),
    access,
    benefits: (Array.isArray(at(v, "benefits")) ? (at(v, "benefits") as unknown[]) : []).map((b) => (typeof b === "string" ? b : (str(b, "text", "label", "title") ?? ""))).filter(Boolean),
    showOnPricingPage: bool(v, "showOnPricingPage") ?? true,
    isRecommended: bool(v, "isRecommended", "recommended") ?? false,
    hasPurchases: bool(v, "hasPurchases", "hasSubscribers", "purchased", "tierLocked") ?? (subscriberCount > 0 || (num(v, "totalSubscribers", "everSubscribed") ?? 0) > 0),
    createdAt: iso(v, "createdAt"),
    updatedAt: iso(v, "updatedAt", "createdAt"),
    updatedBy: str(v, "updatedBy.displayName", "updatedBy.name", "updatedByName", "lastEditedBy.name") ?? "DANG team",
    audit: rows(at(v, "audit") ?? at(v, "auditHistory") ?? at(v, "history") ?? []).map(toAudit),
    subscriberCount,
    newThisMonth: num(v, "newThisMonth", "newSubscribersThisMonth", "subscribers.newThisMonth"),
    mrr: perCurrency(at(v, "mrr") ?? at(v, "monthlyRecurringRevenue") ?? []),
  };
}

export const planListSchema = z.unknown().transform((raw) => {
  const v = body(raw);
  const items = rows(raw).map(toPlan);
  return { items, ...pageInfo(v, items.length) };
});

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const planDetailSchema = z.unknown().transform((raw): PlanDetail => {
  const v = body(raw);
  const plan = toPlan(at(v, "plan") ?? v);
  const trendRaw = rows(at(v, "trend") ?? at(v, "monthly") ?? at(v, "subscriptionsByMonth") ?? []);
  const monthly = trendRaw.map((m, i) => {
    const month = str(m, "month", "date", "label") ?? "";
    const label = /^\d{4}-\d{2}/.test(month) ? MONTH[Number(month.slice(5, 7)) - 1]! : month;
    return { label, count: num(m, "count", "newSubscribers", "subscriptions", "new") ?? 0, current: i === trendRaw.length - 1 };
  });
  const subs = rows(at(v, "subscribers") ?? at(v, "recentSubscribers") ?? []).map(toSubscription);
  return {
    ...plan,
    subscriberCount: num(v, "subscriberCount", "subscribers.count", "currentSubscribers") ?? plan.subscriberCount,
    newThisMonth: num(v, "newThisMonth", "subscribers.newThisMonth") ?? plan.newThisMonth,
    mrr: Object.keys(plan.mrr).length ? plan.mrr : perCurrency(at(v, "mrr") ?? at(v, "recurringRevenue") ?? []),
    audit: plan.audit.length ? plan.audit : rows(at(v, "audit") ?? at(v, "auditHistory") ?? []).map(toAudit),
    monthly,
    recentSubscribers: subs,
  };
});

export const planStatsSchema = z.unknown().transform((raw): PlanStats => {
  const v = body(raw);
  return {
    activePlans: num(v, "activePlans", "active") ?? 0,
    subscribers: num(v, "currentSubscribers", "subscribers", "totalSubscribers") ?? 0,
    mrr: perCurrency(at(v, "mrr") ?? at(v, "monthlyRecurringRevenue") ?? at(v, "recurringRevenue") ?? []),
  };
});

/* ---------------- Subscriptions ---------------- */

function toTimeline(v: unknown, i: number): TimelineEvent {
  const kind = (str(v, "type", "kind", "event", "action") ?? "").toUpperCase();
  const tone: TimelineEvent["tone"] = /FAIL|PAST_DUE|EXPIRED|CANCEL/.test(kind) ? "danger" : /PAID|RENEW|SUCCESS|START|CREATED|ACTIVAT/.test(kind) ? "success" : /CHANGE|PLAN|WITHDRAW|RESUM|PAUS/.test(kind) ? "brand" : "neutral";
  return {
    id: str(v, "id") ?? String(i),
    tone,
    title: str(v, "title", "label", "summary") ?? (kind.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) || "Update"),
    detail: str(v, "detail", "description", "note") ?? "",
    at: iso(v, "at", "createdAt", "date"),
  };
}

export function toSubscription(v: unknown): Subscription {
  const plan = at(v, "plan") ?? {};
  const change = at(v, "scheduledChange") ?? at(v, "pendingChange");
  return {
    id: str(v, "id") ?? "",
    memberCode: str(v, "reference", "code", "memberCode") ?? "",
    customer: toCustomer(v),
    planId: str(plan, "id") ?? str(v, "planId") ?? "",
    planName: str(plan, "title", "name") ?? str(v, "planName", "planTitle") ?? "Plan",
    interval: cycleOf(str(v, "billingCycle", "interval")),
    amount: money(v, "amount", "price") ?? 0,
    currency: currencyOf(str(v, "currency")),
    provider: providerOf(str(v, "provider", "gateway")),
    status: subStatusOf(str(v, "status"), v),
    startedAt: iso(v, "startedAt", "createdAt"),
    periodStart: iso(v, "currentPeriodStart", "periodStart", "startedAt"),
    periodEnd: iso(v, "currentPeriodEnd", "periodEnd", "expiresAt"),
    nextRenewalAt: str(v, "nextRenewalAt", "renewsAt", "nextBillingAt"),
    retryAt: str(v, "nextRetryAt", "retryAt"),
    graceEndsAt: str(v, "graceEndsAt", "gracePeriodEndsAt"),
    cancelAt: str(v, "cancelAt", "scheduledCancelAt") ?? (bool(v, "cancelAtPeriodEnd") ? str(v, "currentPeriodEnd", "periodEnd") : undefined),
    cancelledBy: (() => {
      const by = (str(v, "cancelledBy", "canceledBy", "cancelRequestedBy") ?? "").toUpperCase();
      return by === "MEMBER" || by === "USER" ? "member" : by ? "staff" : undefined;
    })(),
    scheduledChange: isObj(change)
      ? { planId: str(change, "planId", "plan.id") ?? "", planName: str(change, "planName", "plan.title", "plan.name") ?? "New plan", at: iso(change, "at", "effectiveAt", "startsAt") }
      : undefined,
  };
}

export const subscriptionListSchema = z.unknown().transform((raw) => {
  const v = body(raw);
  const items = rows(raw).map(toSubscription);
  return { items, ...pageInfo(v, items.length) };
});

export const subscriptionSchema = z.unknown().transform((raw): SubscriptionDetail => {
  const v = body(raw);
  const sub = toSubscription(at(v, "subscription") ?? v);
  return {
    ...sub,
    timeline: rows(at(v, "timeline") ?? at(v, "events") ?? []).map(toTimeline),
    billing: rows(at(v, "billingHistory") ?? at(v, "billing") ?? at(v, "payments") ?? at(v, "transactions") ?? []).map(toTransaction),
  };
});

export const subscriberStatsSchema = z.unknown().transform((raw): SubscriberStats => {
  const v = body(raw);
  const activeRaw = at(v, "active") ?? at(v, "activeByCurrency");
  const activeBy = countsPerCurrency(at(v, "activeByCurrency") ?? (isObj(activeRaw) || Array.isArray(activeRaw) ? (at(activeRaw, "byCurrency") ?? activeRaw) : []));
  const sum = Object.values(activeBy).reduce((n, x) => n + (x ?? 0), 0);
  const renewing = at(v, "renewingIn7Days") ?? at(v, "renewing7d") ?? at(v, "renewingSoon");
  return {
    active: num(v, "active.total", "activeTotal", "active") ?? sum,
    activeBy,
    pastDue: num(v, "pastDue", "past_due") ?? 0,
    expired: num(v, "expired") ?? 0,
    scheduledCancel: num(v, "scheduledToCancel", "scheduledCancel", "scheduled_cancel") ?? 0,
    renewing7d: num(renewing, "count", "total") ?? (typeof renewing === "number" ? renewing : 0),
    renewing7dAmount: perCurrency(at(renewing, "amounts") ?? at(renewing, "byCurrency") ?? at(renewing, "expected") ?? []),
  };
});

export const planChangeSchema = z.unknown().transform((raw): PlanChangeResult => {
  const v = body(raw);
  const change = at(v, "change") ?? v;
  return { pending: bool(change, "pending") ?? false, adjustment: minor(num(change, "adjustmentMinorUnits")), currency: str(change, "currency") ? currencyOf(str(change, "currency")) : undefined };
});
