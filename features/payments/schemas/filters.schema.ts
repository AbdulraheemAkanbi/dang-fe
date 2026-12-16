import { z } from "zod";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
} from "@/features/learning-hub/schemas/course-filters.schema";

const pageSize = z.coerce
  .number()
  .refine((n): n is (typeof PAGE_SIZES)[number] =>
    (PAGE_SIZES as readonly number[]).includes(n)
  )
  .catch(DEFAULT_PAGE_SIZE);
const page = z.coerce.number().int().min(1).catch(1);
const optionalAmount = z.coerce.number().int().min(0).optional().catch(undefined);

export const planFiltersSchema = z.object({
  search: z.string().catch(""),
  status: z.enum(["", "active", "inactive", "draft"]).catch(""),
  interval: z.enum(["", "monthly", "annual"]).catch(""),
  sort: z.enum(["subscribers", "name", "price", "updated"]).catch("subscribers"),
  page,
  pageSize,
});
export type PlanFilters = z.infer<typeof planFiltersSchema>;

export const subscriberFiltersSchema = z.object({
  search: z.string().catch(""),
  plan: z.string().catch(""),
  status: z
    .enum(["", "active", "past_due", "paused", "scheduled_cancel", "expired", "cancelled"])
    .catch(""),
  interval: z.enum(["", "monthly", "annual"]).catch(""),
  provider: z.enum(["", "paystack", "flutterwave", "stripe"]).catch(""),
  currency: z.enum(["", "NGN", "GBP", "USD", "EUR"]).catch(""),
  /** Next renewal within N days. */
  renewal: z.enum(["", "7", "30"]).catch(""),
  page,
  pageSize,
});
export type SubscriberFilters = z.infer<typeof subscriberFiltersSchema>;

export const transactionFiltersSchema = z.object({
  search: z.string().catch(""),
  range: z.enum(["today", "7d", "30d", "90d", "custom"]).catch("30d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  source: z.enum(["", "membership", "course", "event", "other"]).catch(""),
  status: z.enum(["", "successful", "pending", "failed", "refunded"]).catch(""),
  provider: z.enum(["", "paystack", "flutterwave", "stripe"]).catch(""),
  currency: z.enum(["", "NGN", "GBP", "USD", "EUR"]).catch(""),
  min: optionalAmount,
  max: optionalAmount,
  page,
  pageSize,
});
export type TransactionFilters = z.infer<typeof transactionFiltersSchema>;
