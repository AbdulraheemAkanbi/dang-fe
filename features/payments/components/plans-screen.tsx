"use client";

import { Crown, Eye, MoreVertical, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { usePlans, usePlanStats } from "../hooks/use-payments";
import { useUrlState } from "../hooks/use-url-state";
import { planFiltersSchema } from "../schemas/filters.schema";
import type { Plan, PlanRow, PlanSort } from "../types";
import { PlanStatusDialog, type PlanAction } from "./plan-status-dialog";
import {
  FilterSelect,
  formatAmount,
  formatDate,
  InfoNote,
  KpiCard,
  ListFooter,
  perCurrencyText,
  PlanStatusBadge,
  TwoLine,
} from "./shared";

const SORT_OPTIONS: readonly { value: PlanSort; label: string }[] = [
  { value: "subscribers", label: "Most subscribers" },
  { value: "name", label: "Name" },
  { value: "price", label: "Highest price" },
  { value: "updated", label: "Recently updated" },
];

export function PlanIcon({ plan, className }: { plan: Pick<Plan, "tone" | "iconUrl" | "name">; className?: string }) {
  return plan.iconUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={plan.iconUrl} alt="" className={cn("size-10 shrink-0 rounded-lg object-cover", className)} />
  ) : (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg text-white",
        plan.tone === "gold" ? "bg-[#e5a13a]" : "bg-brand-500",
        className
      )}
    >
      <Crown className="size-5" />
    </span>
  );
}

/** "₦8,000" + "NGN • monthly" (or both prices when a plan offers both). */
export function priceLines(plan: Pick<Plan, "monthlyPrice" | "annualPrice" | "currency" | "prices">): { top: string; bottom: string } {
  if (plan.monthlyPrice === undefined && plan.annualPrice === undefined) return { top: "No price yet", bottom: "Needed to publish" };
  const others = [...new Set(plan.prices.map((p) => p.currency).filter((c) => c !== plan.currency))];
  const parts: string[] = [];
  if (plan.monthlyPrice !== undefined) parts.push(`${formatAmount(plan.monthlyPrice, plan.currency, false)} / mo`);
  if (plan.annualPrice !== undefined) parts.push(`${formatAmount(plan.annualPrice, plan.currency, false)} / yr`);
  const only = parts.length === 1;
  return {
    top: only
      ? formatAmount(plan.monthlyPrice ?? plan.annualPrice ?? 0, plan.currency, false)
      : (parts[0] ?? ""),
    bottom: `${only ? `${plan.currency} • ${plan.monthlyPrice !== undefined ? "monthly" : "yearly"}` : `${parts[1]} • ${plan.currency}`}${others.length ? ` • also ${others.join(", ")}` : ""}`,
  };
}

export function PlansScreen() {
  const [f, setF] = useUrlState(planFiltersSchema);
  const [search, setSearch] = useState(f.search);
  const debounced = useDebouncedValue(search, 300);
  const router = useRouter();
  useEffect(() => {
    if (debounced !== f.search) setF({ search: debounced });
  }, [debounced, f.search, setF]);

  const { data, isPending, isError, refetch } = usePlans(f);
  const { data: stats, isPending: statsPending } = usePlanStats();
  const [target, setTarget] = useState<{ plan: PlanRow; action: PlanAction } | null>(null);
  const filtered = f.search !== "" || f.status !== "" || f.interval !== "";

  const columns: readonly DataTableColumn<PlanRow>[] = [
    {
      id: "plan",
      header: "Plan",
      cell: (p) => (
        <Link href={`/payments/plans/${p.id}`} className="group flex items-center gap-3">
          <PlanIcon plan={p} />
          <TwoLine top={<span className="font-medium group-hover:text-brand-500">{p.name}</span>} bottom={p.description} />
        </Link>
      ),
    },
    {
      id: "price",
      header: "Price",
      cell: (p) => {
        const l = priceLines(p);
        return <TwoLine top={l.top} bottom={l.bottom} />;
      },
    },
    {
      id: "subscribers",
      header: "Subscribers",
      cell: (p) => <span className="font-medium text-ink">{p.subscriberCount.toLocaleString("en-NG")}</span>,
    },
    { id: "status", header: "Status", cell: (p) => <PlanStatusBadge status={p.status} /> },
    {
      id: "updated",
      header: "Last updated",
      cell: (p) => <TwoLine top={formatDate(p.updatedAt)} bottom={p.updatedBy !== "DANG team" ? `by ${p.updatedBy}` : undefined} />,
    },
    {
      id: "actions",
      header: "Actions",
      cell: (p) => (
        <span className="flex items-center gap-1 text-ink">
          <Link href={`/payments/plans/${p.id}`} aria-label={`View ${p.name}`} className="rounded-md p-2 hover:bg-black/5">
            <Eye className="size-[18px]" aria-hidden />
          </Link>
          <Link href={`/payments/plans/${p.id}/edit`} aria-label={`Edit ${p.name}`} className="rounded-md p-2 hover:bg-black/5">
            <Pencil className="size-[18px]" aria-hidden />
          </Link>
          <DropdownMenu
            label={`More actions for ${p.name}`}
            triggerClassName="rounded-md p-2 hover:bg-black/5"
            trigger={<MoreVertical className="size-[18px]" aria-hidden />}
            items={[
              {
                id: "subscribers",
                label: "View subscribers",
                onSelect: () => router.push(`/payments/subscribers?plan=${p.id}`),
              },
              ...(p.status === "draft"
                ? [
                    { id: "edit", label: "Continue editing", onSelect: () => router.push(`/payments/plans/${p.id}/edit`) },
                    { id: "publish", label: "Publish plan", onSelect: () => setTarget({ plan: p, action: "publish" }) },
                    ...(p.hasPurchases ? [] : [{ id: "delete", label: "Delete draft", tone: "danger" as const, divider: true, onSelect: () => setTarget({ plan: p, action: "delete" }) }]),
                  ]
                : [
                    {
                      id: "status",
                      label: p.status === "active" ? "Deactivate plan" : "Activate plan",
                      tone: p.status === "active" ? ("danger" as const) : ("default" as const),
                      onSelect: () => setTarget({ plan: p, action: "status" }),
                    },
                  ]),
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard
          label="Active plans"
          loading={statsPending}
          value={stats?.activePlans ?? ""}
          caption="Available for new subscriptions"
        />
        <KpiCard
          label="Current subscribers"
          loading={statsPending}
          value={stats?.subscribers.toLocaleString("en-NG") ?? ""}
          caption="Across all plans"
        />
        <KpiCard
          label="Monthly recurring"
          loading={statsPending}
          value={stats ? perCurrencyText(stats.mrr) : ""}
          valueClassName={stats && Object.keys(stats.mrr).length > 1 ? "text-[20px]" : undefined}
          caption="Each currency on its own, never converted"
        />
      </div>

      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search plans by name"
            placeholder="Search plans by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            wrapperClassName="w-full sm:w-80 lg:mr-auto"
          />
          <FilterSelect
            label="Status"
            value={f.status}
            onChange={(status) => setF({ status })}
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
              { value: "draft", label: "Draft" },
            ]}
          />
          <FilterSelect
            label="Interval"
            value={f.interval}
            onChange={(interval) => setF({ interval })}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "annual", label: "Annual" },
            ]}
          />
          <FilterSelect
            label="Sort"
            value={f.sort}
            onChange={(sort) => setF({ sort: sort || "subscribers" })}
            options={SORT_OPTIONS}
            className="min-w-[200px]"
          />
          <LinkButton href="/payments/plans/new" variant="dark" leftIcon={<Plus className="size-4" aria-hidden />}>
            Create plan
          </LinkButton>
        </div>

        {isError ? (
          <p className="py-12 text-center text-sm text-ink-muted">
            Couldn’t load plans.{" "}
            <button type="button" onClick={() => void refetch()} className="font-medium text-brand-500 hover:underline">
              Try again
            </button>
          </p>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data?.items ?? []}
              getRowId={(p) => p.id}
              isLoading={isPending}
              minWidth={900}
              emptyState={filtered ? "No plans match these filters." : "No plans yet. Create the first one."}
            />
            {data && data.totalItems > 0 && (
              <ListFooter
                page={data.page}
                totalPages={data.totalPages}
                pageSize={data.pageSize}
                summary={`Showing ${data.items.length} of ${data.totalItems} plans`}
                onPageChange={(page) => setF({ page })}
                onPageSizeChange={(pageSize) => setF({ pageSize })}
              />
            )}
          </>
        )}
      </Card>

      <InfoNote>
        Course prices are managed in Learning Hub and event ticket prices in Events. This page manages
        membership plans only. “Inactive” stops new subscriptions; existing subscribers are never
        cancelled automatically.
      </InfoNote>

      <PlanStatusDialog plan={target?.plan ?? null} action={target?.action} onClose={() => setTarget(null)} />
    </div>
  );
}
