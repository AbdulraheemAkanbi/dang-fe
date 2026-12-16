"use client";

import { ArrowRight, Check, Pause, Pencil, Play, Send, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { ACCESS_RULES, TIER_LABEL } from "../labels";
import { usePlan } from "../hooks/use-payments";
import type { AuditEvent, Subscription } from "../types";
import { PlanStatusDialog, type PlanAction } from "./plan-status-dialog";
import {
  BackLink,
  DetailRows,
  formatAmount,
  formatDate,
  formatDateTime,
  InfoNote,
  KpiCard,
  Panel,
  perCurrencyText,
  PersonCell,
  PlanStatusBadge,
  SubStatusBadge,
  Timeline,
} from "./shared";

const AUDIT_TONE: Record<AuditEvent["kind"], "warning" | "brand" | "success" | "neutral" | "danger"> = {
  price: "warning",
  benefit: "brand",
  published: "success",
  created: "neutral",
  status: "danger",
  updated: "brand",
};

const SUB_COLUMNS: readonly DataTableColumn<Subscription>[] = [
  {
    id: "member",
    header: "Member",
    cell: (s) => (
      <Link href={`/payments/subscribers/${s.id}`} className="block hover:[&_span]:text-brand-500">
        <PersonCell name={s.customer.name} email={s.customer.email} />
      </Link>
    ),
  },
  { id: "started", header: "Started", cell: (s) => <span className="text-ink">{formatDate(s.startedAt)}</span> },
  {
    id: "status",
    header: "Status",
    headerClassName: "w-32",
    cell: (s) => <SubStatusBadge status={s.status} />,
  },
];

function SubscriptionBars({ months }: { months: { label: string; count: number; current: boolean }[] }) {
  const max = Math.max(1, ...months.map((m) => m.count));
  return (
    <figure>
      <div className="flex h-[150px] items-end gap-2 sm:gap-3" role="img" aria-label={`New subscriptions per month: ${months.map((m) => `${m.label} ${m.count}`).join(", ")}`}>
        {months.map((m, i) => (
          <div key={`${m.label}-${i}`} className="group relative flex h-full flex-1 flex-col justify-end">
            <span className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
              {m.count}
            </span>
            <span
              className={cn("block rounded-t-[3px]", m.current ? "bg-brand-500" : "bg-[#cfccf7]")}
              style={{ height: `${Math.max(4, (m.count / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden>
        {months.map((m, i) => (
          <span key={`${m.label}-${i}`} className="flex-1 text-center text-[11px] text-ink-muted">
            {m.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function PlanDetailScreen({ planId }: { planId: string }) {
  const { data: plan, isPending, isError } = usePlan(planId);
  const router = useRouter();
  const [action, setAction] = useState<PlanAction | null>(null);

  if (isPending)
    return (
      <div className="space-y-5">
        <Skeleton className="h-16" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  if (isError)
    return (
      <div className="space-y-5">
        <BackLink href="/payments/plans">Back to Plans & Pricing</BackLink>
        <Card className="p-10 text-center text-sm text-ink-muted">This plan doesn’t exist or couldn’t be loaded.</Card>
      </div>
    );

  const interval = plan.monthlyPrice !== undefined ? "month" : "year";
  const price = plan.monthlyPrice ?? plan.annualPrice;
  const otherPrices = plan.prices.filter((p) => p.currency !== plan.currency);
  const bothPrices = plan.monthlyPrice !== undefined && plan.annualPrice !== undefined;

  return (
    <div className="space-y-5">
      <BackLink href="/payments/plans">Back to Plans & Pricing</BackLink>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-[26px] font-medium">{plan.name}</h1>
            <PlanStatusBadge status={plan.status} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {plan.description} • {TIER_LABEL[plan.tier]} access{price !== undefined && ` • ${bothPrices ? "Monthly or annual" : interval === "month" ? "Monthly" : "Annual"}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {plan.status === "draft" ? (
            <>
              {!plan.hasPurchases && (
                <Button variant="outline-danger" size="lg" leftIcon={<Trash2 className="size-4" aria-hidden />} onClick={() => setAction("delete")}>
                  Delete
                </Button>
              )}
              <Button variant="outline" size="lg" leftIcon={<Send className="size-4" aria-hidden />} onClick={() => setAction("publish")}>
                Publish
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="lg"
              leftIcon={plan.status === "active" ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
              onClick={() => setAction("status")}
            >
              {plan.status === "active" ? "Deactivate" : "Activate"}
            </Button>
          )}
          <LinkButton href={`/payments/plans/${plan.id}/edit`} variant="dark" size="lg" leftIcon={<Pencil className="size-4" aria-hidden />}>
            {plan.status === "draft" ? "Continue editing" : "Edit plan"}
          </LinkButton>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Current price"
          value={price === undefined ? "Not set" : `${formatAmount(price, plan.currency, false)} / ${interval}`}
          caption={price === undefined ? "Add a price to publish" : `${plan.currency} • recurring${bothPrices ? ` • ${formatAmount(plan.annualPrice ?? 0, plan.currency, false)}/yr` : ""}`}
        />
        <KpiCard
          label="Current subscribers"
          value={plan.subscriberCount.toLocaleString("en-NG")}
          caption={plan.newThisMonth !== undefined ? `+${plan.newThisMonth} this month` : "Active, past due and scheduled to cancel"}
        />
        <KpiCard
          label="Monthly recurring"
          value={perCurrencyText(plan.mrr)}
          valueClassName={Object.keys(plan.mrr).length > 1 ? "text-[20px]" : undefined}
          caption="From active subscriptions, per currency"
        />
        <KpiCard label="Created" value={formatDate(plan.createdAt)} caption={`Last updated ${formatDate(plan.updatedAt)}`} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Panel title="Plan configuration">
            <DetailRows
              rows={[
                { label: "Description", value: <span className="block max-w-sm">{plan.description}</span> },
                {
                  label: "Price",
                  value:
                    [
                      plan.monthlyPrice !== undefined && `${formatAmount(plan.monthlyPrice, plan.currency, false)} ${plan.currency} / month`,
                      plan.annualPrice !== undefined && `${formatAmount(plan.annualPrice, plan.currency, false)} ${plan.currency} / year`,
                    ]
                      .filter(Boolean)
                      .join(" • ") || "Not set",
                },
                ...(otherPrices.length
                  ? [
                      {
                        label: "Other currencies",
                        value: otherPrices.map((p) => `${formatAmount(p.amount, p.currency)} / ${p.cycle === "monthly" ? "month" : "year"}`).join(" • "),
                      },
                    ]
                  : []),
                { label: "Billing interval", value: price === undefined ? "—" : bothPrices ? "Monthly or annual • recurring" : `${interval === "month" ? "Monthly" : "Annual"} • recurring` },
                { label: "Access level", value: `${TIER_LABEL[plan.tier]}${plan.hasPurchases ? " • locked, people have bought it" : ""}` },
                { label: "Pricing page", value: `${plan.showOnPricingPage ? "Shown" : "Hidden"}${plan.isRecommended ? " • marked recommended" : ""}` },
                ...(plan.identifier ? [{ label: "Plan code", value: <span className="font-mono text-[13px]">{plan.identifier}</span> }] : []),
              ]}
            />
          </Panel>

          <Panel title="Benefits & access">
            <ul className="space-y-3.5">
              {ACCESS_RULES.map((rule) => {
                const on = plan.access.includes(rule.id);
                return (
                  <li key={rule.id} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                        on ? "bg-success-soft text-success" : "bg-surface-page text-ink-subtle"
                      )}
                    >
                      {on ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                    </span>
                    <span>
                      <span className={cn("block text-sm", on ? "text-ink" : "text-ink-subtle")}>
                        {rule.label}
                        <span className="sr-only">{on ? " (included)" : " (not included)"}</span>
                      </span>
                      <span className="block text-xs text-ink-muted">{on ? rule.detail : "Not included in this plan"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {plan.benefits.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-[13px] font-medium text-ink">Member-facing benefits</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {plan.benefits.map((b) => <li key={b}>{b}</li>)}
                </ul>
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Audit history">
          {plan.audit.length === 0 && <p className="text-sm text-ink-muted">No changes recorded yet.</p>}
          <Timeline
            items={plan.audit.map((e) => ({
              id: e.id,
              tone: AUDIT_TONE[e.kind],
              title: e.title,
              detail: e.detail,
              meta: `${e.actor} • ${formatDateTime(e.at)}`,
            }))}
          />
          <InfoNote className="mt-5">
            Historical transactions keep the price that was charged. Changing price never rewrites past payments.
          </InfoNote>
        </Panel>
      </div>

      {plan.monthly.length > 0 && (
        <Panel title="New subscriptions" description={`Last ${plan.monthly.length} months • ${plan.monthly.at(-1)?.label ?? ""} is month-to-date`}>
          <SubscriptionBars months={plan.monthly} />
        </Panel>
      )}

      <Panel
        title="Recent subscribers"
        action={
          plan.subscriberCount > 0 && (
            <Link href={`/payments/subscribers?plan=${plan.id}`} className="inline-flex items-center gap-1 text-sm text-brand-500 hover:underline">
              View all {plan.subscriberCount.toLocaleString("en-NG")} subscribers <ArrowRight className="size-4" aria-hidden />
            </Link>
          )
        }
      >
        <DataTable
          columns={SUB_COLUMNS}
          rows={plan.recentSubscribers}
          getRowId={(s) => s.id}
          minWidth={560}
          emptyState="No one has subscribed to this plan yet."
        />
      </Panel>

      <PlanStatusDialog plan={action ? plan : null} action={action ?? undefined} onClose={() => setAction(null)} onDeleted={() => router.push("/payments/plans")} />
    </div>
  );
}
