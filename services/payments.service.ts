import type { PlanFilters, SubscriberFilters, TransactionFilters } from "@/features/payments/schemas/filters.schema";
import type { BillingInterval, CancelTiming, DateRange, PayCurrency, Plan, PlanInput, PlanPrice } from "@/features/payments/types";
import { http } from "./core/http-client";
import {
  ACCESS_FIELD,
  CYCLE_CODE,
  overviewSchema,
  planChangeSchema,
  planDetailSchema,
  planListSchema,
  planStatsSchema,
  PROVIDER_CODE,
  SOURCE_CODE,
  SUB_STATUS_CODE,
  subscriberStatsSchema,
  subscriptionListSchema,
  subscriptionSchema,
  TIER_CODE,
  transactionListSchema,
  transactionSchema,
  TX_STATUS_CODE,
} from "./contracts/payments.contract";
import { uploadsService } from "./uploads.service";

/** `/admin/payments/*`: revenue overview, plans, subscribers and transactions. */

const BASE = "/admin/payments";
const enc = encodeURIComponent;
const DAY = 86_400_000;

/** yyyy-mm-dd in Lagos. */
const lagosYmd = (ms: number) => new Date(ms + 3_600_000).toISOString().slice(0, 10);

/** The API's from/to (yyyy-mm-dd, inclusive) for a preset or custom range. */
export function rangeDates(range: DateRange, now = Date.now()): { from: string; to: string } {
  const today = lagosYmd(now);
  const back = (days: number) => lagosYmd(now - days * DAY);
  switch (range.preset) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: back(6), to: today };
    case "90d":
      return { from: back(89), to: today };
    case "custom": {
      const from = range.from ?? back(29);
      const to = range.to ?? today;
      return from <= to ? { from, to } : { from: to, to: from };
    }
    default:
      return { from: back(29), to: today };
  }
}

const minorUnits = (n: number | undefined) => (n === undefined ? undefined : Math.round(n * 100));

function transactionQuery(f: TransactionFilters, paged = true) {
  const { from, to } = rangeDates({ preset: f.range, from: f.from, to: f.to });
  return {
    q: f.search.trim() || undefined,
    from,
    to,
    source: f.source ? SOURCE_CODE[f.source] : undefined,
    status: f.status ? TX_STATUS_CODE[f.status] : undefined,
    provider: f.provider ? PROVIDER_CODE[f.provider] : undefined,
    currency: f.currency || undefined,
    minAmount: minorUnits(f.min),
    maxAmount: minorUnits(f.max),
    page: paged ? f.page : undefined,
    pageSize: paged ? f.pageSize : undefined,
  };
}

function subscriberQuery(f: SubscriberFilters, paged = true) {
  return {
    q: f.search.trim() || undefined,
    planId: f.plan || undefined,
    status: f.status ? SUB_STATUS_CODE[f.status] : undefined,
    interval: f.interval ? CYCLE_CODE[f.interval] : undefined,
    provider: f.provider ? PROVIDER_CODE[f.provider] : undefined,
    currency: f.currency || undefined,
    renewsWithinDays: f.renewal ? Number(f.renewal) : undefined,
    page: paged ? f.page : undefined,
    pageSize: paged ? f.pageSize : undefined,
  };
}

/** The plan's full price list: this currency's prices from the form, other currencies kept as they were. */
function pricesFor(input: PlanInput, current?: Plan) {
  const kept: PlanPrice[] = (current?.prices ?? []).filter((p) => p.currency !== input.currency);
  const mine: PlanPrice[] = [];
  if (input.monthlyPrice !== undefined) mine.push({ cycle: "monthly", currency: input.currency, amount: input.monthlyPrice });
  if (input.annualPrice !== undefined) mine.push({ cycle: "annual", currency: input.currency, amount: input.annualPrice });
  return [...mine, ...kept].map((p) => ({ billingCycle: CYCLE_CODE[p.cycle], currency: p.currency, amountMinorUnits: Math.round(p.amount * 100) }));
}

async function planBody(input: PlanInput, current?: Plan) {
  const icon = input.iconUrl && input.iconUrl !== current?.iconUrl ? await uploadsService.uploadFromUrl(input.iconUrl, "PLAN_ICON") : undefined;
  return {
    title: input.name.trim(),
    description: input.description.trim(),
    // The access level can't change once anyone has bought the plan.
    tier: current?.hasPurchases ? undefined : TIER_CODE[input.tier],
    iconUploadId: icon,
    removeIcon: current?.iconUrl && !input.iconUrl ? true : undefined,
    prices: pricesFor(input, current),
    benefits: input.benefits,
    showOnPricingPage: input.showOnPricingPage,
    isRecommended: input.isRecommended,
    ...Object.fromEntries(Object.entries(ACCESS_FIELD).map(([id, field]) => [field, input.access.includes(id as never)])),
  };
}

export const paymentsService = {
  getOverview: (range: DateRange, currency: PayCurrency) => {
    const custom = range.preset === "custom" || range.preset === "90d";
    const dates = custom ? rangeDates(range) : undefined;
    return http.get(`${BASE}/overview`, {
      query: { range: custom ? "custom" : range.preset, from: dates?.from, to: dates?.to, currency },
      schema: overviewSchema,
    });
  },

  listTransactions: (f: TransactionFilters) => http.get(`${BASE}/transactions`, { query: transactionQuery(f), schema: transactionListSchema }),
  exportTransactions: (f: TransactionFilters) => http.download(`${BASE}/transactions/export`, { query: transactionQuery(f, false) }),
  getTransaction: (id: string) => http.get(`${BASE}/transactions/${enc(id)}`, { schema: transactionSchema }),
  /** The printable HTML receipt (needs the bearer token, so it's fetched, not linked). */
  receipt: (id: string) => http.download(`${BASE}/transactions/${enc(id)}/receipt`),
  /** Owner only. Leave `amount` out to refund what is left. */
  refund: (id: string, v: { amount?: number; reason: string }) =>
    http.post(`${BASE}/transactions/${enc(id)}/refund`, { body: { amountMinorUnits: minorUnits(v.amount), reason: v.reason.trim() }, schema: transactionSchema }),
  /** Owner only: settle a refund the provider never clearly answered. */
  resolveRefund: (id: string, refundId: string, outcome: "SENT" | "NOT_SENT") =>
    http.post(`${BASE}/transactions/${enc(id)}/refunds/${enc(refundId)}/resolve`, { body: { outcome } }),

  getPlanStats: () => http.get(`${BASE}/plans/summary`, { schema: planStatsSchema }),
  listPlans: (f: PlanFilters) =>
    http.get(`${BASE}/plans`, {
      query: { q: f.search.trim() || undefined, status: f.status || undefined, interval: f.interval ? CYCLE_CODE[f.interval] : undefined, sort: f.sort, page: f.page, pageSize: f.pageSize },
      schema: planListSchema,
    }),
  /** Plans open to new subscriptions (for Change plan). */
  async listActivePlans() {
    const res = await http.get(`${BASE}/plans`, { query: { status: "active", sort: "name", page: 1, pageSize: 100 }, schema: planListSchema });
    return res.items;
  },
  exportPlans: () => http.download(`${BASE}/plans/export`),
  getPlan: (id: string) => http.get(`${BASE}/plans/${enc(id)}`, { schema: planDetailSchema }),

  async createPlan(input: PlanInput): Promise<{ id: string; name: string }> {
    const body = await planBody(input);
    const res = await http.post(`${BASE}/plans`, { body: { ...body, code: input.code || undefined, publish: input.status === "active" }, schema: planDetailSchema });
    return { id: res.id, name: res.name };
  },

  /** Edits the plan; a draft saved with "Publish" is published after. */
  async updatePlan(current: Plan, input: PlanInput): Promise<{ id: string; name: string }> {
    await http.patch(`${BASE}/plans/${enc(current.id)}`, { body: await planBody(input, current) });
    if (current.status === "draft" && input.status === "active") await http.post(`${BASE}/plans/${enc(current.id)}/publish`);
    return { id: current.id, name: input.name.trim() };
  },

  publishPlan: (id: string) => http.post(`${BASE}/plans/${enc(id)}/publish`),
  setPlanStatus: (id: string, status: "active" | "inactive") => http.post(`${BASE}/plans/${enc(id)}/${status === "active" ? "activate" : "deactivate"}`),
  /** Only a draft nobody has bought. */
  deletePlan: (id: string) => http.delete(`${BASE}/plans/${enc(id)}`),

  getSubscriberStats: () => http.get(`${BASE}/subscribers/summary`, { schema: subscriberStatsSchema }),
  listSubscriptions: (f: SubscriberFilters) => http.get(`${BASE}/subscribers`, { query: subscriberQuery(f), schema: subscriptionListSchema }),
  exportSubscriptions: (f: SubscriberFilters) => http.download(`${BASE}/subscribers/export`, { query: subscriberQuery(f, false) }),
  getSubscription: (id: string) => http.get(`${BASE}/subscribers/${enc(id)}`, { schema: subscriptionSchema }),
  /** `now` ends paid access immediately and doesn't refund. */
  cancelSubscription: (id: string, when: CancelTiming) => http.post(`${BASE}/subscribers/${enc(id)}/cancel`, { body: { when } }),
  withdrawCancel: (id: string) => http.post(`${BASE}/subscribers/${enc(id)}/withdraw-cancel`),
  changeSubscriptionPlan: (id: string, planId: string, cycle?: BillingInterval) =>
    http.post(`${BASE}/subscribers/${enc(id)}/change-plan`, { body: { planId, billingCycle: cycle ? CYCLE_CODE[cycle] : undefined }, schema: planChangeSchema }),
};
