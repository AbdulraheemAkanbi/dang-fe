"use client";

import { CalendarDays, ChevronDown, Filter } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { rangeDates } from "@/services/payments.service";
import { PROVIDER_LABEL, SOURCE_LABEL } from "../labels";
import { useTransactions } from "../hooks/use-payments";
import { useUrlState } from "../hooks/use-url-state";
import { transactionFiltersSchema, type TransactionFilters } from "../schemas/filters.schema";
import { PAY_CURRENCIES, type PayCurrency, type Transaction } from "../types";
import {
  FilterChip,
  FilterSelect,
  formatAmount,
  formatDate,
  formatDayMonth,
  formatTime,
  ListFooter,
  SourceDot,
  TwoLine,
  TxStatusBadge,
} from "./shared";
import { TransactionDrawer } from "./transaction-drawer";

const RANGE_LABEL: Record<TransactionFilters["range"], string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  custom: "Custom range",
};

function rangeText(f: TransactionFilters): string {
  if (f.range === "today") return `Today, ${formatDate(new Date().toISOString())}`;
  const { from, to } = rangeDates({ preset: f.range, from: f.from, to: f.to });
  return `${formatDayMonth(`${from}T12:00:00Z`)} – ${formatDate(`${to}T12:00:00Z`)}`;
}

const plain = (n: number) => n.toLocaleString("en-NG");

function AmountFilter({
  f,
  onApply,
}: {
  f: TransactionFilters;
  onApply: (min: number | undefined, max: number | undefined) => void;
}) {
  const [min, setMin] = useState(f.min?.toString() ?? "");
  const [max, setMax] = useState(f.max?.toString() ?? "");
  const parse = (v: string) => (v.trim() === "" ? undefined : Number(v.replace(/,/g, "")));
  const lo = parse(min);
  const hi = parse(max);
  const invalid = (lo !== undefined && Number.isNaN(lo)) || (hi !== undefined && Number.isNaN(hi)) || (lo !== undefined && hi !== undefined && lo > hi);

  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-3 rounded-lg bg-surface-page p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) onApply(lo, hi);
      }}
    >
      <label className="text-[13px] text-ink-muted">
        Min amount
        <Input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} placeholder="5,000" className="mt-1 h-10 w-40" invalid={invalid} />
      </label>
      <label className="text-[13px] text-ink-muted">
        Max amount
        <Input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="300,000" className="mt-1 h-10 w-40" invalid={invalid} />
      </label>
      <Button type="submit" disabled={invalid}>
        Apply
      </Button>
      <p className={cn("basis-full text-xs", invalid ? "text-danger" : "text-ink-subtle")}>
        {invalid ? "Min must be a number below max." : "Amounts are in each transaction’s own currency."}
      </p>
    </form>
  );
}

export function TransactionsScreen() {
  const [f, setF, reset] = useUrlState(transactionFiltersSchema);
  const [search, setSearch] = useState(f.search);
  const debounced = useDebouncedValue(search, 300);
  useEffect(() => {
    if (debounced !== f.search) setF({ search: debounced });
  }, [debounced, f.search, setF]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [txId, setTxId] = useState<string | null>(null);
  const { data, isPending, isError, refetch } = useTransactions(f);

  const amountChip =
    f.min !== undefined || f.max !== undefined
      ? `Amount: ${f.min !== undefined ? plain(f.min) : "Any"} – ${f.max !== undefined ? plain(f.max) : "Any"}`
      : null;
  const anyFilter = Boolean(f.search || f.source || f.status || f.provider || f.currency || amountChip || f.range !== "30d");

  const columns: readonly DataTableColumn<Transaction>[] = [
    {
      id: "reference",
      header: "Reference",
      cell: (t) => (
        <button type="button" onClick={() => setTxId(t.id)} className="whitespace-nowrap text-ink hover:text-brand-500 hover:underline">
          {t.reference}
        </button>
      ),
    },
    {
      id: "customer",
      header: "Customer",
      cell: (t) => <TwoLine top={t.customer.name} bottom={<span className="block max-w-[170px] truncate">{t.customer.email}</span>} />,
    },
    { id: "source", header: "Source", cell: (t) => <SourceDot source={t.source} label={SOURCE_LABEL[t.source]} /> },
    { id: "item", header: "Item", cell: (t) => <TwoLine top={t.item} bottom={t.itemDetail} className="max-w-[160px]" /> },
    {
      id: "amount",
      header: "Amount",
      cell: (t) => <span className="whitespace-nowrap font-medium text-ink">{formatAmount(t.amount, t.currency, false)}</span>,
    },
    { id: "method", header: "Method", cell: (t) => <TwoLine top={PROVIDER_LABEL[t.provider]} bottom={t.method} /> },
    { id: "paid", header: "Paid on", cell: (t) => <TwoLine top={formatDayMonth(t.paidAt)} bottom={formatTime(t.paidAt)} className="whitespace-nowrap" /> },
    { id: "status", header: "Status", cell: (t) => <TxStatusBadge status={t.status} /> },
  ];

  const first = data ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = data ? first + data.items.length - 1 : 0;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          aria-label="Search transactions"
          placeholder="Search reference, name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          wrapperClassName="w-full lg:w-auto lg:flex-1"
        />
        <DropdownMenu
          label="Date range"
          width={220}
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
          trigger={
            <>
              <CalendarDays className="size-4 text-ink-muted" aria-hidden />
              <span className="whitespace-nowrap">{rangeText(f)}</span>
              <ChevronDown className="size-4 text-ink-muted" aria-hidden />
            </>
          }
          items={(Object.keys(RANGE_LABEL) as TransactionFilters["range"][]).map((range) => ({
            id: range,
            label: `${RANGE_LABEL[range]}${f.range === range ? " ✓" : ""}`,
            onSelect: () => setF({ range, from: undefined, to: undefined }),
          }))}
        />
        <Button
          variant="outline"
          leftIcon={<Filter className="size-4" aria-hidden />}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((o) => !o)}
          className={cn(moreOpen && "border-brand-500 text-brand-500")}
        >
          More filters
        </Button>
      </div>

      {f.range === "custom" && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
          <label className="flex items-center gap-2">
            From
            <input type="date" value={f.from ?? ""} max={f.to} onChange={(e) => setF({ from: e.target.value || undefined })} className="h-10 rounded-lg border border-line bg-white px-3 text-ink" />
          </label>
          <label className="flex items-center gap-2">
            To
            <input type="date" value={f.to ?? ""} min={f.from} onChange={(e) => setF({ to: e.target.value || undefined })} className="h-10 rounded-lg border border-line bg-white px-3 text-ink" />
          </label>
        </div>
      )}

      {moreOpen && (
        <AmountFilter
          key={`${f.min}-${f.max}`}
          f={f}
          onApply={(min, max) => {
            setF({ min, max });
            setMoreOpen(false);
          }}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className="text-sm text-ink-muted">Filters:</span>
        <FilterSelect
          label="Source"
          value={f.source}
          onChange={(source) => setF({ source })}
          options={(["membership", "course", "event", "other"] as const).map((v) => ({ value: v, label: SOURCE_LABEL[v] }))}
        />
        <FilterSelect
          label="Status"
          value={f.status}
          onChange={(status) => setF({ status })}
          options={[
            { value: "successful", label: "Successful" },
            { value: "pending", label: "Pending" },
            { value: "failed", label: "Failed" },
            { value: "refunded", label: "Refunded" },
          ]}
        />
        <FilterSelect
          label="Provider"
          value={f.provider}
          onChange={(provider) => setF({ provider })}
          options={(["paystack", "flutterwave", "stripe"] as const).map((v) => ({ value: v, label: PROVIDER_LABEL[v] }))}
        />
        <FilterSelect
          label="Currency"
          value={f.currency}
          onChange={(currency) => setF({ currency })}
          options={PAY_CURRENCIES.map((c) => ({ value: c, label: c }))}
        />
        {amountChip && <FilterChip label={amountChip} onRemove={() => setF({ min: undefined, max: undefined })} />}
        {f.search && <FilterChip label={`Search: “${f.search}”`} onRemove={() => { setSearch(""); setF({ search: "" }); }} />}
        {anyFilter && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              reset();
            }}
            className="ml-1 text-sm font-medium text-brand-500 hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-1 rounded-lg bg-surface-page px-4 py-3 text-[13px] text-ink-muted" aria-live="polite">
        <span className="font-medium text-ink">{data ? data.totalItems.toLocaleString("en-NG") : "—"} transactions</span>
        {data && Object.keys(data.totals).length > 0 ? (
          (Object.entries(data.totals) as [PayCurrency, number][]).map(([c, n]) => (
            <span key={c}>
              Successful: {formatAmount(n, c, c !== "NGN")}
              {c === "NGN" ? " NGN" : ""}
            </span>
          ))
        ) : (
          <span>Successful: —</span>
        )}
        <span>Currencies are totalled separately — no conversion applied</span>
      </div>

      <div className="mt-4">
        {isError ? (
          <p className="py-12 text-center text-sm text-ink-muted">
            Couldn’t load transactions.{" "}
            <button type="button" onClick={() => void refetch()} className="font-medium text-brand-500 hover:underline">
              Try again
            </button>
          </p>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data?.items ?? []}
              getRowId={(t) => t.id}
              isLoading={isPending}
              minWidth={1080}
              emptyState={anyFilter ? "No transactions match these filters." : "No transactions in this period."}
            />
            {data && data.totalItems > 0 && (
              <ListFooter
                page={data.page}
                totalPages={data.totalPages}
                pageSize={data.pageSize}
                summary={`Showing ${first}–${last} of ${data.totalItems.toLocaleString("en-NG")} • “Paid on” is the provider-confirmed payment date`}
                onPageChange={(page) => setF({ page })}
                onPageSizeChange={(pageSize) => setF({ pageSize })}
              />
            )}
          </>
        )}
      </div>

      <TransactionDrawer id={txId} onClose={() => setTxId(null)} />
    </Card>
  );
}
