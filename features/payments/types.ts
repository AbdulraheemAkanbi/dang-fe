import type { Currency, Trend } from "@/types/common";

export type RevenueSource = "membership" | "course" | "event";
export type TransactionStatus = "successful" | "pending" | "failed" | "refunded";
export type Provider = "paystack" | "flutterwave" | "stripe";
export type BillingInterval = "monthly" | "annual";

export interface Customer {
  /** Member id in the Members module (`/members/[id]`). */
  memberId: string;
  name: string;
  email: string;
}

export interface Transaction {
  id: string;
  /** e.g. "DNG-TX-26102-0184" */
  reference: string;
  customer: Customer;
  source: RevenueSource;
  /** "DANG Leader", "Personal Finance 101", "Hangout Lagos" */
  item: string;
  /** "Monthly", "Course", "2 × Regular" */
  itemDetail: string;
  amount: number;
  currency: Currency;
  provider: Provider;
  /** "Card •••• 4417", "Bank transfer", "USSD" */
  method: string;
  /** Provider-confirmed payment date. */
  paidAt: string;
  status: TransactionStatus;
  /** Provider message for failed payments. */
  failureReason?: string;
  /** Provider fee in the transaction currency. */
  fee: number;
  subscriptionId?: string;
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
  grossTrend: Trend;
  net: number;
  netTrend: Trend;
  successful: number;
  successfulTrend: Trend;
  failed: number;
  failedTrend: CountTrend;
}

export interface RevenuePoint {
  /** yyyy-mm-dd */
  date: string;
  label: string;
  membership: number;
  course: number;
  event: number;
  total: number;
}

export interface SourceBreakdown {
  source: RevenueSource;
  amount: number;
  count: number;
  share: number;
}

export interface RevenueOverview {
  kpis: RevenueKpis;
  trend: RevenuePoint[];
  sources: SourceBreakdown[];
  refunds: number;
  fees: number;
  recent: Transaction[];
}

/* ---------------- Plans ---------------- */

export type PlanStatus = "active" | "inactive" | "draft";

/** Existing DANG access rules a plan can grant (spec tiers). */
export type AccessRuleId = "community" | "live" | "leaderboard" | "inner_circle";

export interface AuditEvent {
  id: string;
  kind: "price" | "benefit" | "published" | "created" | "status" | "updated";
  title: string;
  detail: string;
  actor: string;
  at: string;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  /** Immutable after creation, e.g. "plan_dang_leader_monthly". */
  identifier: string;
  iconUrl?: string;
  /** Tile colour in the plans table. */
  tone: "gold" | "brand";
  currency: Currency;
  /** At least one of these is set. */
  monthlyPrice?: number;
  annualPrice?: number;
  status: PlanStatus;
  access: AccessRuleId[];
  benefits: string[];
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  audit: AuditEvent[];
}

export interface PlanRow extends Plan {
  subscriberCount: number;
  newThisMonth: number;
  /** Monthly recurring revenue from this plan's active subscriptions. */
  mrr: number;
}

export interface PlanDetail extends PlanRow {
  /** Last 12 months, oldest first; the last month is month-to-date. */
  monthly: { label: string; count: number; current: boolean }[];
  recentSubscribers: Subscription[];
}

export interface PlanStats {
  activePlans: number;
  subscribers: number;
  mrrNgn: number;
}

export interface PlanInput {
  name: string;
  description: string;
  iconUrl?: string;
  currency: Currency;
  monthlyPrice?: number;
  annualPrice?: number;
  access: AccessRuleId[];
  benefits: string[];
  status: "active" | "draft";
}

export type PlanSort = "subscribers" | "name" | "price" | "updated";

/* ---------------- Subscriptions ---------------- */

export type SubscriptionStatus =
  | "active"
  | "past_due"
  | "scheduled_cancel"
  | "expired"
  | "cancelled";

export interface TimelineEvent {
  id: string;
  tone: "success" | "danger" | "brand" | "neutral";
  title: string;
  detail: string;
  at: string;
}

export interface Subscription {
  id: string;
  /** "DNG-M-20417" */
  memberCode: string;
  customer: Customer;
  planId: string;
  planName: string;
  interval: BillingInterval;
  amount: number;
  currency: Currency;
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
  /** A plan change that applies at the next renewal. */
  scheduledChange?: { planId: string; planName: string; at: string };
}

export interface SubscriptionDetail extends Subscription {
  timeline: TimelineEvent[];
  billing: Transaction[];
}

export interface SubscriberStats {
  active: number;
  activeNgn: number;
  activeUsd: number;
  pastDue: number;
  scheduledCancel: number;
  renewing7d: number;
  renewing7dAmount: number;
}

export type CancelTiming = "period_end" | "immediately";
export type ChangeTiming = "now" | "next_renewal";
