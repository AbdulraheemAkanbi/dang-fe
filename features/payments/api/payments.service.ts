import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { CURRENT_ADMIN } from "@/config/current-admin";
import { createId } from "@/lib/id";
import type { Currency, Paginated } from "@/types/common";
import {
  ACCESS_RULES,
  planStore,
  subscriptionStore,
  transactionStore,
} from "../data/mock";
import type {
  PlanFilters,
  SubscriberFilters,
  TransactionFilters,
} from "../schemas/filters.schema";
import type {
  CancelTiming,
  ChangeTiming,
  DateRange,
  Plan,
  PlanDetail,
  PlanInput,
  PlanRow,
  PlanStats,
  PlanStatus,
  RevenueOverview,
  RevenuePoint,
  RevenueSource,
  SubscriberStats,
  Subscription,
  SubscriptionDetail,
  TimelineEvent,
  Transaction,
} from "../types";

const delay = (ms = 350): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const DAY = 86_400_000;
/** Africa/Lagos is UTC+1 all year (no DST). */
const LAGOS_OFFSET = 3_600_000;
const startOfLagosDay = (ms: number): number =>
  Math.floor((ms + LAGOS_OFFSET) / DAY) * DAY - LAGOS_OFFSET;
const ymdToMs = (ymd: string): number =>
  new Date(`${ymd}T00:00:00+01:00`).getTime();

/** [start, end) in ms for a preset or custom range. */
export function resolveRange(range: DateRange, now = Date.now()): [number, number] {
  const today = startOfLagosDay(now);
  switch (range.preset) {
    case "today":
      return [today, now];
    case "7d":
      return [today - 6 * DAY, now];
    case "90d":
      return [today - 89 * DAY, now];
    case "custom": {
      const from = range.from ? ymdToMs(range.from) : today - 29 * DAY;
      const to = range.to ? ymdToMs(range.to) + DAY : now;
      return from <= to ? [from, Math.min(to, now)] : [to - DAY, from + DAY];
    }
    default:
      return [today - 29 * DAY, now];
  }
}

function paginate<T>(all: T[], page: number, pageSize: number): Paginated<T> {
  const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
  const safe = Math.min(page, totalPages);
  return {
    items: all.slice((safe - 1) * pageSize, safe * pageSize),
    page: safe,
    pageSize,
    totalItems: all.length,
    totalPages,
  };
}

const pct = (current: number, previous: number): number =>
  previous === 0 ? 0 : Math.round(((current - previous) / previous) * 1000) / 10;

const inWindow = (tx: Transaction, [from, to]: [number, number]) => {
  const t = new Date(tx.paidAt).getTime();
  return t >= from && t < to;
};

const isCollected = (tx: Transaction) =>
  tx.status === "successful" || tx.status === "refunded";

function money(txs: Transaction[]) {
  const ngn = txs.filter((t) => t.currency === "NGN" && isCollected(t));
  const gross = ngn.reduce((s, t) => s + t.amount, 0);
  const refunds = ngn
    .filter((t) => t.status === "refunded")
    .reduce((s, t) => s + t.amount, 0);
  const fees = ngn.reduce((s, t) => s + t.fee, 0);
  return { gross, refunds, fees, net: gross - refunds - fees };
}

const SHORT_DATE = {
  format: (d: Date) => {
    const p = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }).formatToParts(d);
    const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
    return `${get("day")} ${get("month")}`;
  },
};
const HOUR = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Africa/Lagos",
});

function trendSeries(txs: Transaction[], [from, to]: [number, number]): RevenuePoint[] {
  const span = to - from;
  // Hourly for a single day, weekly beyond a month, otherwise daily.
  const step = span <= DAY ? 3_600_000 : span > 45 * DAY ? 7 * DAY : DAY;
  const buckets: RevenuePoint[] = [];
  for (let t = from; t < to; t += step) {
    const d = new Date(t);
    buckets.push({
      date: d.toISOString().slice(0, 10),
      label: step < DAY ? HOUR.format(d) : SHORT_DATE.format(d),
      membership: 0,
      course: 0,
      event: 0,
      total: 0,
    });
  }
  for (const tx of txs) {
    if (tx.status !== "successful" || tx.currency !== "NGN") continue;
    const i = Math.floor((new Date(tx.paidAt).getTime() - from) / step);
    const b = buckets[i];
    if (!b) continue;
    b[tx.source] += tx.amount;
    b.total += tx.amount;
  }
  return buckets;
}

function matchesTx(tx: Transaction, f: TransactionFilters, q: string): boolean {
  if (f.source && tx.source !== f.source) return false;
  if (f.status && tx.status !== f.status) return false;
  if (f.provider && tx.provider !== f.provider) return false;
  if (f.currency && tx.currency !== f.currency) return false;
  if (f.min !== undefined && tx.amount < f.min) return false;
  if (f.max !== undefined && tx.amount > f.max) return false;
  return (
    !q ||
    tx.reference.toLowerCase().includes(q) ||
    tx.customer.name.toLowerCase().includes(q) ||
    tx.customer.email.toLowerCase().includes(q)
  );
}

export interface TransactionList extends Paginated<Transaction> {
  totals: Record<Currency, number>;
}

/* ---------------- Plans helpers ---------------- */

const LIVE: ReadonlySet<Subscription["status"]> = new Set([
  "active",
  "past_due",
  "scheduled_cancel",
]);

const monthlyValue = (s: Subscription) =>
  s.interval === "monthly" ? s.amount : s.amount / 12;

function toRow(plan: Plan): PlanRow {
  const subs = subscriptionStore.filter(
    (s) => s.planId === plan.id && LIVE.has(s.status)
  );
  const monthAgo = Date.now() - 30 * DAY;
  return {
    ...plan,
    subscriberCount: subs.length,
    newThisMonth: subs.filter((s) => new Date(s.startedAt).getTime() >= monthAgo)
      .length,
    mrr: Math.round(
      subs
        .filter((s) => s.currency === "NGN")
        .reduce((sum, s) => sum + monthlyValue(s), 0)
    ),
  };
}

const primaryPrice = (p: Plan) => p.monthlyPrice ?? p.annualPrice ?? 0;

function findPlan(id: string): Plan {
  const plan = planStore.find((p) => p.id === id);
  if (!plan) throw new ApiError(404, "Plan not found");
  return plan;
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function planIdentifier(name: string, input: Pick<PlanInput, "monthlyPrice" | "annualPrice" | "currency">): string {
  const interval = input.monthlyPrice !== undefined ? "monthly" : input.annualPrice !== undefined ? "annual" : "monthly";
  const base = `plan_${slug(name) || "untitled"}_${interval}`;
  return input.currency === "USD" ? `${base}_usd` : base;
}

const MONEY = (amount: number, currency: Currency) =>
  `${currency === "NGN" ? "₦" : "$"}${amount.toLocaleString("en-NG")}`;

/* ---------------- Subscriptions helpers ---------------- */

function findSub(id: string): Subscription {
  const sub = subscriptionStore.find((s) => s.id === id);
  if (!sub) throw new ApiError(404, "Subscription not found");
  return sub;
}

function subReference(sub: Subscription, n: number): string {
  const num = Number(sub.id.replace(/\D/g, "")) || 417;
  return `DNG-TX-${26_100 + (n % 3)}-${String((num * 7 + n) % 10_000).padStart(4, "0")}`;
}

/** Billing history + timeline are derived from the subscription so every row is consistent. */
function detailFor(sub: Subscription): SubscriptionDetail {
  const base = {
    customer: sub.customer,
    source: "membership" as const,
    item: sub.planName,
    itemDetail: sub.interval === "monthly" ? "Monthly" : "Annual",
    amount: sub.amount,
    currency: sub.currency,
    provider: sub.provider,
    method: sub.provider === "stripe" ? "Card •••• 8820" : "Card •••• 4417",
    subscriptionId: sub.id,
  };
  const start = new Date(sub.startedAt).getTime();
  const billing: Transaction[] = [];
  const timeline: TimelineEvent[] = [];
  const failedRenewal = sub.status === "past_due" || sub.status === "expired";

  if (failedRenewal) {
    const at = new Date(sub.periodStart).getTime() - (sub.status === "expired" ? -DAY * 15 : 0);
    billing.push({
      ...base,
      id: `${sub.id}-tx-renew`,
      reference: subReference(sub, 3),
      paidAt: new Date(Math.min(at, Date.now() - DAY * 3)).toISOString(),
      status: "failed",
      failureReason: "Insufficient funds",
      fee: 0,
    });
    timeline.push({
      id: `${sub.id}-t-renew`,
      tone: "danger",
      title: "Renewal payment failed",
      detail: `${sub.provider === "stripe" ? "Stripe" : "Paystack"}: insufficient funds${sub.retryAt ? ` • retry ${new Date(sub.retryAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}` : ""}`,
      at: billing[0]?.paidAt ?? sub.periodStart,
    });
  }
  if (sub.status === "scheduled_cancel" && sub.cancelAt) {
    timeline.push({
      id: `${sub.id}-t-cancel`,
      tone: "neutral",
      title: "Cancellation scheduled",
      detail: `Access ends ${new Date(sub.cancelAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Lagos" })}`,
      at: new Date(Date.now() - 2 * DAY).toISOString(),
    });
  }
  if (sub.status === "cancelled") {
    timeline.push({
      id: `${sub.id}-t-cancelled`,
      tone: "neutral",
      title: "Subscription cancelled",
      detail: "Paid-tier access ended",
      at: sub.periodEnd,
    });
  }

  const ok: Transaction = {
    ...base,
    id: `${sub.id}-tx-ok`,
    reference: subReference(sub, 2),
    paidAt: new Date(start + 5 * 60_000).toISOString(),
    status: "successful",
    fee: Math.min(Math.round(sub.amount * 0.015) + 100, 2_000),
  };
  const firstFail: Transaction = {
    ...base,
    id: `${sub.id}-tx-fail`,
    reference: subReference(sub, 1),
    paidAt: new Date(start).toISOString(),
    status: "failed",
    failureReason: "Card declined by issuer",
    fee: 0,
  };
  billing.push(ok, firstFail);
  timeline.push(
    {
      id: `${sub.id}-t-paid`,
      tone: "success",
      title: "Payment succeeded",
      detail: `${MONEY(sub.amount, sub.currency)} • ${ok.reference}`,
      at: ok.paidAt,
    },
    {
      id: `${sub.id}-t-created`,
      tone: "brand",
      title: "Subscription created",
      detail: `${sub.planName} • ${sub.interval === "monthly" ? "Monthly" : "Annual"}`,
      at: ok.paidAt,
    },
    {
      id: `${sub.id}-t-access`,
      tone: "brand",
      title: "Access granted",
      detail: `${sub.planName} benefits unlocked`,
      at: ok.paidAt,
    },
    {
      id: `${sub.id}-t-firstfail`,
      tone: "danger",
      title: "Payment attempt failed",
      detail: "Card declined by issuer",
      at: firstFail.paidAt,
    },
  );
  // Newest first; ties keep insertion order (payment → created → access).
  timeline.sort((a, b) => b.at.localeCompare(a.at));
  return { ...sub, billing, timeline };
}

function matchesSub(s: Subscription, f: SubscriberFilters, q: string, now: number): boolean {
  if (f.plan && s.planId !== f.plan) return false;
  if (f.status && s.status !== f.status) return false;
  if (f.interval && s.interval !== f.interval) return false;
  if (f.provider && s.provider !== f.provider) return false;
  if (f.renewal) {
    const limit = now + Number(f.renewal) * DAY;
    const t = s.nextRenewalAt ? new Date(s.nextRenewalAt).getTime() : Infinity;
    if (s.status !== "active" || t > limit) return false;
  }
  return (
    !q ||
    s.customer.name.toLowerCase().includes(q) ||
    s.customer.email.toLowerCase().includes(q) ||
    s.id.toLowerCase().includes(q) ||
    s.memberCode.toLowerCase().includes(q)
  );
}

/* ---------------- Service ---------------- */

export const paymentsService = {
  async getOverview(range: DateRange): Promise<RevenueOverview> {
    if (!isMockMode)
      return apiRequest<RevenueOverview>("/payments/overview", {
        query: { range: range.preset, from: range.from, to: range.to },
      });
    await delay();
    const window = resolveRange(range);
    const span = window[1] - window[0];
    const prevWindow: [number, number] = [window[0] - span, window[0]];
    const current = transactionStore.filter((t) => inWindow(t, window));
    const previous = transactionStore.filter((t) => inWindow(t, prevWindow));
    const cur = money(current);
    const prev = money(previous);
    const count = (txs: Transaction[], st: Transaction["status"]) =>
      txs.filter((t) => t.status === st).length;
    const periodLabel = "vs prev.";

    const successfulNgn = current.filter(
      (t) => t.status === "successful" && t.currency === "NGN"
    );
    const total = successfulNgn.reduce((s, t) => s + t.amount, 0);
    const sources = (["membership", "course", "event"] as RevenueSource[]).map(
      (source) => {
        const txs = successfulNgn.filter((t) => t.source === source);
        const amount = txs.reduce((s, t) => s + t.amount, 0);
        return {
          source,
          amount,
          count: txs.length,
          share: total ? Math.round((amount / total) * 100) : 0,
        };
      }
    );

    return {
      kpis: {
        gross: cur.gross,
        grossTrend: { changePercent: pct(cur.gross, prev.gross), periodLabel },
        net: cur.net,
        netTrend: { changePercent: pct(cur.net, prev.net), periodLabel },
        successful: count(current, "successful"),
        successfulTrend: {
          changePercent: pct(count(current, "successful"), count(previous, "successful")),
          periodLabel,
        },
        failed: count(current, "failed"),
        failedTrend: {
          change: count(current, "failed") - count(previous, "failed"),
          periodLabel,
        },
      },
      trend: trendSeries(current, window),
      sources,
      refunds: cur.refunds,
      fees: Math.round(cur.fees),
      recent: transactionStore.slice(0, 5),
    };
  },

  async listTransactions(f: TransactionFilters): Promise<TransactionList> {
    if (!isMockMode)
      return apiRequest<TransactionList>("/payments/transactions", { query: { ...f } });
    await delay(300);
    const window = resolveRange({ preset: f.range, from: f.from, to: f.to });
    const q = f.search.trim().toLowerCase();
    const rows = transactionStore.filter(
      (t) => inWindow(t, window) && matchesTx(t, f, q)
    );
    const totals: Record<Currency, number> = { NGN: 0, USD: 0 };
    for (const t of rows) if (t.status === "successful") totals[t.currency] += t.amount;
    totals.USD = Math.round(totals.USD * 100) / 100;
    return { ...paginate(rows, f.page, f.pageSize), totals };
  },

  /** CSV of every transaction matching the filters (pagination ignored). */
  async exportTransactions(f: TransactionFilters): Promise<string> {
    if (!isMockMode)
      return apiRequest<string>("/payments/transactions/export", { query: { ...f } });
    await delay(400);
    const window = resolveRange({ preset: f.range, from: f.from, to: f.to });
    const q = f.search.trim().toLowerCase();
    const cell = (v: string | number) => {
      const text = String(v);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const header = ["Reference", "Customer", "Email", "Source", "Item", "Detail", "Amount", "Currency", "Provider", "Method", "Paid on", "Status", "Fee"];
    const rows = transactionStore
      .filter((t) => inWindow(t, window) && matchesTx(t, f, q))
      .map((t) =>
        [t.reference, t.customer.name, t.customer.email, t.source, t.item, t.itemDetail, t.amount, t.currency, t.provider, t.method, t.paidAt, t.status, t.fee]
          .map(cell)
          .join(",")
      );
    return [header.join(","), ...rows].join("\n");
  },

  async getTransaction(id: string): Promise<Transaction> {
    if (!isMockMode) return apiRequest<Transaction>(`/payments/transactions/${id}`);
    await delay(200);
    const tx =
      transactionStore.find((t) => t.id === id) ??
      subscriptionStore
        .map(detailFor)
        .flatMap((s) => s.billing)
        .find((t) => t.id === id);
    if (!tx) throw new ApiError(404, "Transaction not found");
    return tx;
  },

  async getPlanStats(): Promise<PlanStats> {
    if (!isMockMode) return apiRequest<PlanStats>("/payments/plans/stats");
    await delay(250);
    const rows = planStore.map(toRow);
    return {
      activePlans: rows.filter((p) => p.status === "active").length,
      subscribers: rows.reduce((s, p) => s + p.subscriberCount, 0),
      mrrNgn: rows.reduce((s, p) => s + p.mrr, 0),
    };
  },

  async listPlans(f: PlanFilters): Promise<Paginated<PlanRow>> {
    if (!isMockMode)
      return apiRequest<Paginated<PlanRow>>("/payments/plans", { query: { ...f } });
    await delay(300);
    const q = f.search.trim().toLowerCase();
    const rows = planStore
      .map(toRow)
      .filter(
        (p) =>
          (!f.status || p.status === f.status) &&
          (!f.interval ||
            (f.interval === "monthly" ? p.monthlyPrice : p.annualPrice) !== undefined) &&
          (!q || p.name.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        switch (f.sort) {
          case "name":
            return a.name.localeCompare(b.name);
          case "price":
            return primaryPrice(b) - primaryPrice(a);
          case "updated":
            return b.updatedAt.localeCompare(a.updatedAt);
          default:
            return b.subscriberCount - a.subscriberCount;
        }
      });
    return paginate(rows, f.page, f.pageSize);
  },

  async listActivePlans(): Promise<Plan[]> {
    if (!isMockMode) return apiRequest<Plan[]>("/payments/plans", { query: { status: "active" } });
    await delay(150);
    return planStore.filter((p) => p.status === "active");
  },

  async getPlan(id: string): Promise<PlanDetail> {
    if (!isMockMode) return apiRequest<PlanDetail>(`/payments/plans/${id}`);
    await delay();
    const plan = findPlan(id);
    const row = toRow(plan);
    const subs = subscriptionStore.filter((s) => s.planId === id);
    const now = new Date();
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
      const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      return {
        label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
        current: i === 11,
        count: subs.filter((s) => {
          const t = new Date(s.startedAt).getTime();
          return t >= d.getTime() && t < next.getTime();
        }).length,
      };
    });
    return {
      ...row,
      monthly,
      recentSubscribers: [...subs]
        .filter((s) => LIVE.has(s.status))
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, 3),
    };
  },

  async createPlan(input: PlanInput): Promise<Plan> {
    if (!isMockMode)
      return apiRequest<Plan>("/payments/plans", { method: "POST", body: input });
    await delay(500);
    if (planStore.some((p) => p.name.toLowerCase() === input.name.trim().toLowerCase()))
      throw new ApiError(409, "A plan with this name already exists");
    const now = new Date().toISOString();
    const id = createId();
    const plan: Plan = {
      ...input,
      id,
      identifier: planIdentifier(input.name, input),
      tone: "brand",
      createdAt: now,
      updatedAt: now,
      updatedBy: CURRENT_ADMIN.name,
      audit: [
        ...(input.status === "active"
          ? [{ id: `${id}-pub`, kind: "published" as const, title: "Plan published", detail: "Available for new subscriptions", actor: CURRENT_ADMIN.name, at: now }]
          : []),
        { id: `${id}-new`, kind: "created", title: "Plan created", detail: "Saved as draft", actor: CURRENT_ADMIN.name, at: now },
      ],
    };
    planStore.unshift(plan);
    return plan;
  },

  async updatePlan(id: string, input: PlanInput): Promise<Plan> {
    if (!isMockMode)
      return apiRequest<Plan>(`/payments/plans/${id}`, { method: "PATCH", body: input });
    await delay(500);
    const plan = findPlan(id);
    const now = new Date().toISOString();
    const events: Plan["audit"] = [];
    const priceLine = (label: string, before?: number, after?: number) => {
      if (before === after) return;
      events.push({
        id: `${id}-${label}-${now}`,
        kind: "price",
        title: `${label} price changed ${before !== undefined ? MONEY(before, plan.currency) : "—"} → ${after !== undefined ? MONEY(after, input.currency) : "—"}`,
        detail:
          before !== undefined
            ? `Applies to new subscribers. Existing subscribers renew at ${MONEY(before, plan.currency)}.`
            : "Members can now choose this billing option.",
        actor: CURRENT_ADMIN.name,
        at: now,
      });
    };
    priceLine("Monthly", plan.monthlyPrice, input.monthlyPrice);
    priceLine("Annual", plan.annualPrice, input.annualPrice);
    for (const b of input.benefits.filter((x) => !plan.benefits.includes(x)))
      events.push({ id: `${id}-b-${b}-${now}`, kind: "benefit", title: "Benefit added", detail: `“${b}”`, actor: CURRENT_ADMIN.name, at: now });
    for (const b of plan.benefits.filter((x) => !input.benefits.includes(x)))
      events.push({ id: `${id}-rb-${b}-${now}`, kind: "benefit", title: "Benefit removed", detail: `“${b}”`, actor: CURRENT_ADMIN.name, at: now });
    const accessChanged =
      [...plan.access].sort().join() !== [...input.access].sort().join();
    if (
      plan.name !== input.name ||
      plan.description !== input.description ||
      plan.iconUrl !== input.iconUrl ||
      accessChanged
    )
      events.push({
        id: `${id}-u-${now}`,
        kind: "updated",
        title: "Plan details updated",
        detail: accessChanged
          ? `Access: ${input.access.map((a) => ACCESS_RULES.find((r) => r.id === a)?.label ?? a).join(", ")}`
          : "Name, description or icon changed",
        actor: CURRENT_ADMIN.name,
        at: now,
      });
    if (plan.status === "draft" && input.status === "active")
      events.push({ id: `${id}-pub-${now}`, kind: "published", title: "Plan published", detail: "Available for new subscriptions", actor: CURRENT_ADMIN.name, at: now });
    Object.assign(plan, {
      ...input,
      // Publishing never moves an inactive plan back to draft.
      status: plan.status === "inactive" ? "inactive" : input.status,
      updatedAt: now,
      updatedBy: CURRENT_ADMIN.name,
      audit: [...events, ...plan.audit],
    });
    return plan;
  },

  async setPlanStatus(id: string, status: Exclude<PlanStatus, "draft">): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/payments/plans/${id}`, { method: "PATCH", body: { status } });
    await delay(400);
    const plan = findPlan(id);
    const now = new Date().toISOString();
    plan.status = status;
    plan.updatedAt = now;
    plan.updatedBy = CURRENT_ADMIN.name;
    plan.audit.unshift({
      id: `${id}-s-${now}`,
      kind: "status",
      title: status === "active" ? "Plan reactivated" : "Plan deactivated",
      detail:
        status === "active"
          ? "Available for new subscriptions"
          : "Closed to new subscriptions. Existing subscribers keep renewing.",
      actor: CURRENT_ADMIN.name,
      at: now,
    });
  },

  async getSubscriberStats(): Promise<SubscriberStats> {
    if (!isMockMode) return apiRequest<SubscriberStats>("/payments/subscriptions/stats");
    await delay(250);
    const now = Date.now();
    const active = subscriptionStore.filter(
      (s) => s.status === "active" || s.status === "scheduled_cancel"
    );
    const renewing = subscriptionStore.filter(
      (s) =>
        s.status === "active" &&
        s.nextRenewalAt &&
        new Date(s.nextRenewalAt).getTime() <= now + 7 * DAY
    );
    return {
      active: active.length,
      activeNgn: active.filter((s) => s.currency === "NGN").length,
      activeUsd: active.filter((s) => s.currency === "USD").length,
      pastDue: subscriptionStore.filter((s) => s.status === "past_due").length,
      scheduledCancel: subscriptionStore.filter((s) => s.status === "scheduled_cancel").length,
      renewing7d: renewing.length,
      renewing7dAmount: renewing
        .filter((s) => s.currency === "NGN")
        .reduce((sum, s) => sum + s.amount, 0),
    };
  },

  async listSubscriptions(f: SubscriberFilters): Promise<Paginated<Subscription>> {
    if (!isMockMode)
      return apiRequest<Paginated<Subscription>>("/payments/subscriptions", { query: { ...f } });
    await delay(300);
    const q = f.search.trim().toLowerCase();
    const now = Date.now();
    return paginate(
      subscriptionStore.filter((s) => matchesSub(s, f, q, now)),
      f.page,
      f.pageSize
    );
  },

  async getSubscription(id: string): Promise<SubscriptionDetail> {
    if (!isMockMode) return apiRequest<SubscriptionDetail>(`/payments/subscriptions/${id}`);
    await delay();
    return detailFor(findSub(id));
  },

  async cancelSubscription(id: string, timing: CancelTiming): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/payments/subscriptions/${id}/cancel`, {
        method: "POST",
        body: { timing },
      });
    await delay(500);
    const sub = findSub(id);
    if (sub.status === "cancelled") throw new ApiError(409, "Already cancelled");
    if (timing === "immediately") {
      sub.status = "cancelled";
      sub.periodEnd = new Date().toISOString();
      delete sub.nextRenewalAt;
      delete sub.retryAt;
      delete sub.graceEndsAt;
      delete sub.cancelAt;
    } else {
      sub.status = "scheduled_cancel";
      sub.cancelAt = sub.periodEnd;
      delete sub.nextRenewalAt;
      delete sub.retryAt;
    }
  },

  async changeSubscriptionPlan(id: string, planId: string, timing: ChangeTiming): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/payments/subscriptions/${id}/plan`, {
        method: "POST",
        body: { planId, timing },
      });
    await delay(500);
    const sub = findSub(id);
    const plan = findPlan(planId);
    if (plan.status !== "active") throw new ApiError(409, "That plan isn’t open to subscriptions");
    if (timing === "next_renewal") {
      sub.scheduledChange = {
        planId: plan.id,
        planName: plan.name,
        at: sub.nextRenewalAt ?? sub.periodEnd,
      };
      return;
    }
    delete sub.scheduledChange;
    sub.planId = plan.id;
    sub.planName = plan.name;
    sub.interval = plan.monthlyPrice !== undefined ? "monthly" : "annual";
    sub.amount = plan.monthlyPrice ?? plan.annualPrice ?? sub.amount;
    sub.currency = plan.currency;
    sub.periodStart = new Date().toISOString();
    sub.periodEnd = new Date(
      Date.now() + (sub.interval === "monthly" ? 30 : 365) * DAY
    ).toISOString();
    if (sub.status === "active") sub.nextRenewalAt = sub.periodEnd;
  },
};
