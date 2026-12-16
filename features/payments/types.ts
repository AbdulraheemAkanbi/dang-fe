import type { Trend } from "@/types/common";

/** The API's currencies. Amounts are never converted between them. */
export type PayCurrency = "NGN" | "GBP" | "USD" | "EUR";
export const PAY_CURRENCIES: readonly PayCurrency[] = ["NGN", "GBP", "USD", "EUR"];

export type RevenueSource = "membership" | "course" | "event" | "other";
export type TransactionStatus = "successful" | "pending" | "failed" | "refunded";
export type Provider = "paystack" | "flutterwave" | "stripe";
export type BillingInterval = "monthly" | "annual";

export interface Customer {
  /** Member id in the Members module (`/members/[id]`). */
  memberId: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export type RefundState = "sent" | "checking" | "failed" | "not_sent";

export interface Refund {
  id: string;
  amount: number;
  reason: string;
  state: RefundState;
  /** The refund was sent but recording it failed (the Owner can settle it). */
  recorded: boolean;
  at: string;
  by?: string;
}

export interface Transaction {
  id: string;
  /** e.g. "DNG-TX-26102-0184" */
  reference: string;
  providerReference?: string;
  customer: Customer;
  source: RevenueSource;
  /** "DANG Leader", "Personal Finance 101", "Hangout Lagos" */
  item: string;
  /** "Monthly", "Course", "2 × Regular" */
  itemDetail: string;
  amount: number;
  currency: PayCurrency;
  provider: Provider;
  /** "Card •••• 4417", "Bank transfer", "USSD" */
  method: string;
  /** Provider-confirmed payment date (or the attempt date). */
  paidAt: string;
  status: TransactionStatus;
  /** Provider message for failed payments. */
  failureReason?: string;
  /** Provider fee in the transaction currency, when known. */
  fee?: number;
  subscriptionId?: string;
  /** What the Owner can still refund. */
  refundable?: number;
  refunds: Refund[];
  /** A refund is waiting on the provider's answer. */
  refundNeedsChecking?: boolean;
}

export type DateRangePreset = "today" | "7d" | "30d" | "90d" | "custom";

export interface DateRange {
  preset: DateRangePreset;
  /** yyyy-mm-dd, only for `custom`. */
  from?: string;
  to?: string;
}

export interface CountTrend {
  /** Absolute change vs the previous period (e.g. "+5 failed"). */
  change: number;
  periodLabel: string;
}

export interface RevenueKpis {
  gross: number;
  grossTrend?: Trend;
  net: number;
  netTrend?: Trend;
  successful: number;
  successfulTrend?: Trend;
  failed: number;
  failedTrend?: CountTrend;
}

export interface RevenuePoint {
  /** yyyy-mm-dd */
  date: string;
  label: string;
  membership: number;
  course: number;
  event: number;
  other: number;
  total: number;
}

export interface SourceBreakdown {
  source: RevenueSource;
  amount: number;
  count: number;
  share: number;
}

export interface RevenueOverview {
  currency: PayCurrency;
  kpis: RevenueKpis;
  trend: RevenuePoint[];
  sources: SourceBreakdown[];
  refunds?: number;
  fees?: number;
  recent: Transaction[];
}

/* ---------------- Plans ---------------- */

export type PlanStatus = "active" | "inactive" | "draft";

/** Existing DANG access rules a plan can grant. */
export type AccessRuleId = "community" | "live" | "leaderboard" | "inner_circle";

/** The membership tier a plan unlocks. Can't change once anyone has bought the plan. */
export type PlanTier = "baby" | "boss" | "leader";

export interface AuditEvent {
  id: string;
  kind: "price" | "benefit" | "published" | "created" | "status" | "updated";
  title: string;
  detail: string;
  actor: string;
  at: string;
}

export interface PlanPrice {
  cycle: BillingInterval;
  currency: PayCurrency;
  amount: number;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  /** Plan code, e.g. "DANG_LEADER". */
  identifier: string;
  tier: PlanTier;
  iconUrl?: string;
  /** Tile colour in the plans table. */
  tone: "gold" | "brand";
  /** Every price the plan has, across currencies. */
  prices: PlanPrice[];
  /** The main currency (NGN when it has an NGN price) and its prices. */
  currency: PayCurrency;
  monthlyPrice?: number;
  annualPrice?: number;
  status: PlanStatus;
  access: AccessRuleId[];
  benefits: string[];
  showOnPricingPage: boolean;
  isRecommended: boolean;
  /** Somebody has bought it: the tier is locked and it can't be deleted. */
  hasPurchases: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  audit: AuditEvent[];
}

export interface PlanRow extends Plan {
  subscriberCount: number;
  newThisMonth?: number;
  /** Monthly recurring revenue per currency. */
  mrr: Partial<Record<PayCurrency, number>>;
}

export interface PlanDetail extends PlanRow {
  /** Last 12 months, oldest first; the last month is month-to-date. */
  monthly: { label: string; count: number; current: boolean }[];
  recentSubscribers: Subscription[];
}

export interface PlanStats {
  activePlans: number;
  subscribers: number;
  mrr: Partial<Record<PayCurrency, number>>;
}

export interface PlanInput {
  name: string;
  description: string;
  tier: PlanTier;
  /** data:/blob: URL for a new icon, the current URL to keep it, undefined to remove it. */
  iconUrl?: string;
  currency: PayCurrency;
  monthlyPrice?: number;
  annualPrice?: number;
  access: AccessRuleId[];
  benefits: string[];
  showOnPricingPage: boolean;
  isRecommended: boolean;
  /** Plan code, sent on create only. */
  code?: string;
  status: "active" | "draft";
}

export type PlanSort = "subscribers" | "name" | "price" | "updated";

/* ---------------- Subscriptions ---------------- */

export type SubscriptionStatus = "active" | "past_due" | "paused" | "scheduled_cancel" | "expired" | "cancelled";

export interface TimelineEvent {
  id: string;
  tone: "success" | "danger" | "brand" | "neutral";
  title: string;
  detail: string;
  at: string;
}

export interface Subscription {
  id: string;
  /** "DNG-SUB-…" */
  memberCode: string;
  customer: Customer;
  planId: string;
  planName: string;
  interval: BillingInterval;
  amount: number;
  currency: PayCurrency;
  provider: Provider;
  status: SubscriptionStatus;
  startedAt: string;
  periodStart: string;
  periodEnd: string;
  /** Next charge date; undefined once the subscription has ended. */
  nextRenewalAt?: string;
  /** Payment retry date while past due. */
  retryAt?: string;
  graceEndsAt?: string;
  /** Access ends on this date (scheduled cancellations). */
  cancelAt?: string;
  /** Who scheduled the cancellation. */
  cancelledBy?: "member" | "staff";
  /** A plan or cycle change that applies at the next renewal. */
  scheduledChange?: { planId: string; planName: string; at: string };
}

export interface SubscriptionDetail extends Subscription {
  timeline: TimelineEvent[];
  billing: Transaction[];
}

export interface SubscriberStats {
  active: number;
  /** Active subscriptions per currency. */
  activeBy: Partial<Record<PayCurrency, number>>;
  pastDue: number;
  expired: number;
  scheduledCancel: number;
  renewing7d: number;
  renewing7dAmount: Partial<Record<PayCurrency, number>>;
}

export type CancelTiming = "period_end" | "now";

export interface PlanChangeResult {
  /** Stripe: waiting for Stripe to confirm. */
  pending: boolean;
  /** Paystack/Flutterwave: added to (or credited at) the next renewal. */
  adjustment?: number;
  currency?: PayCurrency;
}
