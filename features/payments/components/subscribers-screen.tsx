"use client";

import { Eye } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { PROVIDER_LABEL } from "../labels";
import { usePlans, useSubscriberStats, useSubscriptions } from "../hooks/use-payments";
import { useUrlState } from "../hooks/use-url-state";
import { planFiltersSchema, subscriberFiltersSchema } from "../schemas/filters.schema";
import { PAY_CURRENCIES, type Subscription, type SubscriptionStatus } from "../types";
import {
  FilterChip,
  FilterSelect,
  formatAmount,
  formatDate,
  formatDayMonth,
  KpiCard,
  ListFooter,
  perCurrencyText,
  PersonCell,
  SubStatusBadge,
} from "./shared";

const STATUS_OPTIONS: readonly { value: SubscriptionStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "past_due", label: "Past due" },
  { value: "paused", label: "Paused" },
  { value: "scheduled_cancel", label: "Scheduled to cancel" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
];
const PROVIDER_OPTIONS = (["paystack", "flutterwave", "stripe"] as const).map((value) => ({
  value,
  label: PROVIDER_LABEL[value],
}));
const ALL_PLANS = planFiltersSchema.parse({ pageSize: 50, sort: "name" });

function renewalCell(s: Subscription) {
  if (s.status === "scheduled_cancel" && s.cancelAt) return `Ends ${formatDayMonth(s.cancelAt)}`;
  if (s.status === "past_due" && s.retryAt) return `Retry ${formatDayMonth(s.retryAt)}`;
  return s.nextRenewalAt ? formatDate(s.nextRenewalAt) : "—";
}

/** The list URL including filters, so "Back to Subscribers" returns to the same view. */
let lastListHref = "/payments/subscribers";
export const subscribersListHref = () => lastListHref;

export function SubscribersScreen() {
  const params = useSearchParams();
  useEffect(() => {
    const qs = params.toString();
    lastListHref = `/payments/subscribers${qs ? `?${qs}` : ""}`;
  }, [params]);
  const [f, setF, reset] = useUrlState(subscriberFiltersSchema);
  const [search, setSearch] = useState(f.search);
  const debounced = useDebouncedValue(search, 300);
  useEffect(() => {
    if (debounced !== f.search) setF({ search: debounced });
  }, [debounced, f.search, setF]);

  const { data, isPending, isError, refetch } = useSubscriptions(f);
  const { data: stats, isPending: statsPending } = useSubscriberStats();
  const { data: plans } = usePlans(ALL_PLANS);
  const planName = (id: string) => plans?.items.find((p) => p.id === id)?.name ?? id;

  // Chips mirror every active filter, so they can be cleared one at a time.
  const chips = [
    f.renewal && { key: "renewal", label: `Renewal: next ${f.renewal} days`, clear: () => setF({ renewal: "" }) },
    f.plan && { key: "plan", label: `Plan: ${planName(f.plan)}`, clear: () => setF({ plan: "" }) },
    f.status && { key: "status", label: `Status: ${STATUS_OPTIONS.find((o) => o.value === f.status)?.label}`, clear: () => setF({ status: "" }) },
    f.interval && { key: "interval", label: `Interval: ${f.interval === "monthly" ? "Monthly" : "Annual"}`, clear: () => setF({ interval: "" }) },
    f.provider && { key: "provider", label: `Payment: ${PROVIDER_LABEL[f.provider]}`, clear: () => setF({ provider: "" }) },
    f.currency && { key: "currency", label: `Currency: ${f.currency}`, clear: () => setF({ currency: "" }) },
    f.search && { key: "search", label: `Search: “${f.search}”`, clear: () => { setSearch(""); setF({ search: "" }); } },
  ].filter((c): c is { key: string; label: string; clear: () => void } => Boolean(c));

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: "member",
      header: "Member",
      cell: (s) => (
        <Link href={`/payments/subscribers/${s.id}`} className="block hover:[&_span]:text-brand-500">
          <PersonCell name={s.customer.name} email={s.customer.email} />
        </Link>
      ),
    },
    { id: "plan", header: "Plan", cell: (s) => <span className="text-ink">{s.planName}</span> },
    { id: "status", header: "Status", cell: (s) => <SubStatusBadge status={s.status} /> },
    {
      id: "amount",
      header: "Amount",
      cell: (s) => <span className="font-medium text-ink">{formatAmount(s.amount, s.currency)}</span>,
    },
    { id: "cycle", header: "Cycle", cell: (s) => <span className="text-ink">{s.interval === "monthly" ? "Monthly" : "Annual"}</span> },
    { id: "renewal", header: "Next renewal", cell: (s) => <span className="text-ink">{renewalCell(s)}</span> },
    {
      id: "view",
      header: <span className="sr-only">View</span>,
      className: "w-12",
      cell: (s) => (
        <Link
          href={`/payments/subscribers/${s.id}`}
          aria-label={`View ${s.customer.name}’s subscription`}
          className="inline-flex rounded-md p-2 text-ink hover:bg-black/5"
        >
          <Eye className="size-[18px]" aria-hidden />
        </Link>
      ),
    },
  ];

  const first = data ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? first + data.items.length - 1 : 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active subscriptions"
          loading={statsPending}
          value={stats?.active.toLocaleString("en-NG") ?? ""}
          caption={
            stats &&
            (Object.entries(stats.activeBy)
              .map(([c, n]) => `${c} ${n?.toLocaleString("en-NG")}`)
              .join(" • ") ||
              "Across all currencies")
          }
          href="/payments/subscribers?status=active"
          active={f.status === "active" && !f.renewal}
        />
        <KpiCard
          label="Past due"
          loading={statsPending}
          value={stats?.pastDue ?? ""}
          valueClassName="text-[#b7791f]"
          caption={stats?.expired ? `In grace period • ${stats.expired.toLocaleString("en-NG")} expired` : "In grace period"}
          href="/payments/subscribers?status=past_due"
          active={f.status === "past_due"}
        />
        <KpiCard
          label="Scheduled to cancel"
          loading={statsPending}
          value={stats?.scheduledCancel ?? ""}
          caption="Access until period end"
          href="/payments/subscribers?status=scheduled_cancel"
          active={f.status === "scheduled_cancel"}
        />
        <KpiCard
          label="Renewing in 7 days"
          loading={statsPending}
          value={stats?.renewing7d ?? ""}
          caption={stats && (Object.keys(stats.renewing7dAmount).length ? `${perCurrencyText(stats.renewing7dAmount)} expected` : "Next 7 days")}
          href="/payments/subscribers?renewal=7"
          active={f.renewal === "7"}
        />
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search subscribers"
            placeholder="Search name, email or subscription reference"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
          />
          <FilterSelect
            label="Plan"
            value={f.plan}
            onChange={(plan) => setF({ plan })}
            options={(plans?.items ?? []).map((p) => ({ value: p.id, label: p.name }))}
          />
          <FilterSelect label="Status" value={f.status} onChange={(status) => setF({ status })} options={STATUS_OPTIONS} />
          <FilterSelect
            label="Interval"
            value={f.interval}
            onChange={(interval) => setF({ interval })}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "annual", label: "Annual" },
            ]}
          />
          <FilterSelect label="Payment" value={f.provider} onChange={(provider) => setF({ provider })} options={PROVIDER_OPTIONS} />
          <FilterSelect label="Currency" value={f.currency} onChange={(currency) => setF({ currency })} options={PAY_CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </div>

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-muted">Filters:</span>
            {chips.map((c) => <FilterChip key={c.key} label={c.label} onRemove={c.clear} />)}
            <button
              type="button"
              onClick={() => {
                setSearch("");
                reset();
              }}
              className="ml-1 font-medium text-brand-500 hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}

        <p className="mb-3 mt-4 text-[13px] text-ink-muted" aria-live="polite">
          {data
            ? data.totalItems === 0
              ? "No subscribers match these filters"
              : `Showing ${first}–${last} of ${data.totalItems.toLocaleString("en-NG")} subscribers${chips.length ? " matching filters" : ""}`
            : " "}
        </p>

        {isError ? (
          <p className="py-12 text-center text-sm text-ink-muted">
            Couldn’t load subscribers.{" "}
            <button type="button" onClick={() => void refetch()} className="font-medium text-brand-500 hover:underline">
              Try again
            </button>
          </p>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data?.items ?? []}
              getRowId={(s) => s.id}
              isLoading={isPending}
              minWidth={960}
              emptyState={
                <>
                  No subscribers match these filters.{" "}
                  <button type="button" onClick={() => { setSearch(""); reset(); }} className="font-medium text-brand-500 hover:underline">
                    Clear filters
                  </button>
                </>
              }
            />
            {data && data.totalItems > 0 && (
              <ListFooter
                page={data.page}
                totalPages={data.totalPages}
                pageSize={data.pageSize}
                summary="Filters are kept when you return from a subscriber."
                onPageChange={(page) => setF({ page })}
                onPageSizeChange={(pageSize) => setF({ pageSize })}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
