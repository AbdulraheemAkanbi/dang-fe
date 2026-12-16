"use client";

import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  Coins,
  CreditCard,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { Select } from "@/components/ui/select";
import { SOURCE_LABEL } from "../labels";
import { useRevenueOverview } from "../hooks/use-payments";
import { useUrlState } from "../hooks/use-url-state";
import { PAY_CURRENCIES, type DateRangePreset, type RevenueSource, type Transaction } from "../types";
import { RevenueTrendChart } from "./revenue-trend-chart";
import {
  formatAmount,
  formatCompact,
  formatDate,
  formatTime,
  KpiCard,
  PersonCell,
  SOURCE_COLOR,
  TwoLine,
  TxStatusBadge,
} from "./shared";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const overviewSchema = z.object({
  range: z.enum(["today", "7d", "30d", "custom"]).catch("30d"),
  from: ymd,
  to: ymd,
  currency: z.enum(["NGN", "GBP", "USD", "EUR"]).catch("NGN"),
});

/** Pill toggle with the dark selected state from the design. */
export function PillToggle<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("inline-flex rounded-lg border border-line bg-white p-1", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-8 whitespace-nowrap rounded-md px-3 text-[13px] transition-colors",
              active ? "bg-ink font-medium text-white" : "text-ink-muted hover:text-ink"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const RANGE_OPTIONS: readonly { value: Exclude<DateRangePreset, "90d">; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "custom", label: "Custom range" },
];

const pctText = (n: number) => `${n >= 0 ? "+" : ""}${n}%`;

const RECENT_COLUMNS: readonly DataTableColumn<Transaction>[] = [
  {
    id: "customer",
    header: "Customer",
    cell: (t) => <PersonCell name={t.customer.name} email={t.customer.email} />,
  },
  {
    id: "item",
    header: "Item",
    cell: (t) => (
      <TwoLine
        top={`${t.item}${t.source === "course" || t.itemDetail === t.item ? "" : ` • ${t.itemDetail}`}`}
        bottom={t.reference}
      />
    ),
  },
  {
    id: "amount",
    header: "Amount",
    cell: (t) => <span className="font-medium text-ink">{formatAmount(t.amount, t.currency)}</span>,
  },
  {
    id: "date",
    header: "Date",
    cell: (t) => <TwoLine top={formatDate(t.paidAt)} bottom={formatTime(t.paidAt)} />,
  },
  { id: "status", header: "Status", cell: (t) => <TxStatusBadge status={t.status} /> },
];

export function OverviewScreen() {
  const [range, setRange] = useUrlState(overviewSchema);
  const [mode, setMode] = useState<"overall" | "source">("source");
  const { data, isPending, isError, refetch } = useRevenueOverview(
    {
      preset: range.range,
      from: range.from,
      to: range.to,
    },
    range.currency
  );
  const k = data?.kpis;
  const cur = range.currency;
  const money = (n: number) => formatCompact(n, cur);
  const pctTrend = (t: { changePercent: number; periodLabel: string } | undefined) =>
    t && { text: pctText(t.changePercent), up: t.changePercent >= 0, good: t.changePercent >= 0, periodLabel: t.periodLabel };
  // Transactions links keep the selected period.
  const txRange = new URLSearchParams(
    Object.entries({ range: range.range, from: range.from, to: range.to }).filter(
      (e): e is [string, string] => typeof e[1] === "string" && e[1] !== "30d"
    )
  ).toString();
  const txHref = (extra: { source?: RevenueSource; status?: "failed" } = {}) => {
    const qs = new URLSearchParams(txRange);
    if (cur !== "NGN") qs.set("currency", cur);
    if (extra.source) qs.set("source", extra.source);
    if (extra.status) qs.set("status", extra.status);
    const s = qs.toString();
    return `/payments/transactions${s ? `?${s}` : ""}`;
  };
  const totalShare = data?.sources.reduce((s, x) => s + x.amount, 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <PillToggle
          ariaLabel="Date range"
          value={range.range}
          options={RANGE_OPTIONS}
          onChange={(v) => setRange({ range: v, from: undefined, to: undefined })}
        />
        <Select
          aria-label="Currency"
          variant="filter"
          className="h-10 min-w-[120px] text-ink"
          value={cur}
          onChange={(e) => setRange({ currency: e.target.value as typeof cur })}
          options={PAY_CURRENCIES.map((c) => ({ value: c, label: `Currency: ${c}` }))}
        />
        {range.range === "custom" && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <label className="flex items-center gap-2">
              From
              <input
                type="date"
                value={range.from ?? ""}
                max={range.to}
                onChange={(e) => setRange({ from: e.target.value || undefined })}
                className="h-10 rounded-lg border border-line bg-white px-3 text-ink"
              />
            </label>
            <label className="flex items-center gap-2">
              To
              <input
                type="date"
                value={range.to ?? ""}
                min={range.from}
                onChange={(e) => setRange({ to: e.target.value || undefined })}
                className="h-10 rounded-lg border border-line bg-white px-3 text-ink"
              />
            </label>
          </div>
        )}
      </div>

      {isError ? (
        <Card className="p-10 text-center text-sm text-ink-muted">
          Couldn’t load revenue.{" "}
          <button type="button" onClick={() => void refetch()} className="font-medium text-brand-500 hover:underline">
            Try again
          </button>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Gross revenue"
              loading={isPending}
              value={k ? money(k.gross) : ""}
              caption="Before refunds & fees"
              icon={<Coins className="size-5" aria-hidden />}
              iconClassName="bg-brand-500"
              trend={pctTrend(k?.grossTrend)}
            />
            <KpiCard
              label="Net collected"
              loading={isPending}
              value={k ? money(k.net) : ""}
              caption="After refunds & fees"
              icon={<CreditCard className="size-5" aria-hidden />}
              iconClassName="bg-success-accent"
              trend={pctTrend(k?.netTrend)}
            />
            <KpiCard
              label="Successful payments"
              loading={isPending}
              value={k ? k.successful.toLocaleString("en-NG") : ""}
              caption="Completed transactions"
              icon={<CircleCheck className="size-5" aria-hidden />}
              iconClassName="bg-pink-accent"
              trend={pctTrend(k?.successfulTrend)}
            />
            <KpiCard
              label="Failed payments"
              loading={isPending}
              value={k ? k.failed.toLocaleString("en-NG") : ""}
              caption="Attempts, not lost revenue"
              icon={<TriangleAlert className="size-5" aria-hidden />}
              iconClassName="bg-danger"
              href={txHref({ status: "failed" })}
              // More failures is bad, so an increase is red.
              trend={k?.failedTrend && { text: `${k.failedTrend.change >= 0 ? "+" : ""}${k.failedTrend.change}`, up: k.failedTrend.change >= 0, good: k.failedTrend.change <= 0, periodLabel: k.failedTrend.periodLabel }}
            />
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-lg font-medium">Revenue trend</h2>
                  <p className="mt-0.5 text-[13px] text-ink-muted">Successful payments by day • {cur}</p>
                </div>
                <PillToggle
                  ariaLabel="Chart view"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "overall", label: "Overall" },
                    { value: "source", label: "By source" },
                  ]}
                />
              </div>
              {mode === "source" && (
                <ul className="mt-4 flex flex-wrap gap-5 text-[13px] text-ink-muted">
                  {(["membership", "course", "event", ...(data?.trend.some((d) => d.other > 0) ? (["other"] as const) : [])] as const).map((s) => (
                    <li key={s} className="flex items-center gap-2">
                      <span className="size-2 rounded-full" style={{ background: SOURCE_COLOR[s] }} />
                      {s === "event" ? "Event tickets" : s === "other" ? "Other" : `${SOURCE_LABEL[s]}s`}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4">
                {data ? (
                  <RevenueTrendChart data={data.trend} mode={mode} currency={cur} />
                ) : (
                  <Skeleton className="h-[290px]" />
                )}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="font-heading text-lg font-medium">Revenue by source</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">Select a source to open its transactions</p>
              {data ? (
                <>
                  <div className="mt-5 flex h-2 gap-1 overflow-hidden" aria-hidden>
                    {data.sources.map((s) => (
                      <span
                        key={s.source}
                        className="h-full rounded-full"
                        style={{ background: SOURCE_COLOR[s.source], flexGrow: totalShare ? s.amount : 1 }}
                      />
                    ))}
                  </div>
                  <ul className="mt-4 divide-y divide-line">
                    {data.sources.map((s) => (
                      <li key={s.source}>
                        <Link
                          href={txHref({ source: s.source })}
                          className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-surface-page"
                        >
                          <span className="size-2 shrink-0 rounded-full" style={{ background: SOURCE_COLOR[s.source] }} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-ink">
                              {s.source === "event" ? "Event tickets" : s.source === "other" ? "Other" : `${SOURCE_LABEL[s.source]}s`}
                            </span>
                            {s.count > 0 && (
                              <span className="block text-xs text-ink-muted">
                                {s.count.toLocaleString("en-NG")}{" "}
                                {s.source === "membership" ? "payments" : s.source === "course" ? "purchases" : "orders"}
                              </span>
                            )}
                          </span>
                          <span className="text-right">
                            <span className="block text-sm font-medium text-ink">{money(s.amount)}</span>
                            <span className="block text-xs text-ink-muted">{s.share}%</span>
                          </span>
                          <ChevronRight className="size-4 text-ink" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-3 space-y-2 rounded-lg bg-surface-page p-3.5 text-xs">
                    {[
                      ["Gross revenue", money(data.kpis.gross)],
                      ...(data.refunds !== undefined ? [["Refunds", `— ${formatAmount(data.refunds, cur)}`]] : []),
                      ...(data.fees !== undefined ? [["Provider fees", `— ${formatAmount(data.fees, cur)}`]] : []),
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between text-ink-muted">
                        <dt>{label}</dt>
                        <dd className="text-ink">{value}</dd>
                      </div>
                    ))}
                    <div className="flex justify-between font-medium text-ink">
                      <dt>Net collected</dt>
                      <dd>{money(data.kpis.net)}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <Skeleton className="mt-5 h-72" />
              )}
            </Card>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-medium">Recent transactions</h2>
              <Link href="/payments/transactions" className="inline-flex items-center gap-1 text-sm text-brand-500 hover:underline">
                View all <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <DataTable
              columns={RECENT_COLUMNS}
              rows={data?.recent ?? []}
              getRowId={(t) => t.id}
              isLoading={isPending}
              minWidth={760}
              emptyState="No payments in this period."
            />
          </Card>
        </>
      )}
    </div>
  );
}
