"use client";

import { ArrowLeftRight, ArrowRight, ExternalLink, Printer, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useSubscription, useWithdrawCancel } from "../hooks/use-payments";
import { PROVIDER_LABEL } from "../labels";
import type { Transaction } from "../types";
import {
  BackLink,
  DetailRows,
  formatAmount,
  formatDate,
  formatDateTime,
  formatDayMonth,
  Panel,
  SolidAvatar,
  SubStatusBadge,
  Timeline,
  TxStatusBadge,
} from "./shared";
import { subscribersListHref } from "./subscribers-screen";
import { CancelSubscriptionDialog, ChangePlanDialog } from "./subscription-dialogs";
import { openReceipt, TransactionDrawer } from "./transaction-drawer";

export function SubscriberDetailScreen({ subscriptionId }: { subscriptionId: string }) {
  const { data: sub, isPending, isError, error } = useSubscription(subscriptionId);
  const toast = useToastStore((s) => s.push);
  const withdraw = useWithdrawCancel(subscriptionId);
  const [dialog, setDialog] = useState<"cancel" | "change" | null>(null);
  const [txId, setTxId] = useState<string | null>(null);
  const back = <BackLink href={subscribersListHref()}>Back to Subscribers</BackLink>;

  if (isPending)
    return (
      <div className="space-y-5">
        {back}
        <Skeleton className="h-36" />
        <Skeleton className="h-96" />
      </div>
    );
  if (isError)
    return (
      <div className="space-y-5">
        {back}
        <Card className="p-10 text-center text-sm text-ink-muted">{errorMessage(error) || "This subscription doesn’t exist or couldn’t be loaded."}</Card>
      </div>
    );

  const ended = sub.status === "cancelled" || sub.status === "expired";
  const canCancel = !ended && sub.status !== "scheduled_cancel";
  const receiptError = (e: unknown) => toast({ tone: "error", title: "Couldn’t open the receipt", description: errorMessage(e) });
  const withdrawNow = () =>
    withdraw.mutate(undefined, {
      onSuccess: () => toast({ tone: "success", title: "Cancellation withdrawn", description: `${sub.customer.name}’s membership carries on and renews as usual.` }),
      onError: (e) => toast({ tone: "error", title: "Couldn’t withdraw the cancellation", description: errorMessage(e) }),
    });
  const per = sub.interval === "monthly" ? "month" : "year";

  const billingColumns: readonly DataTableColumn<Transaction>[] = [
    { id: "date", header: "Date", cell: (t) => <span className="text-ink">{formatDate(t.paidAt)}</span> },
    {
      id: "reference",
      header: "Reference",
      cell: (t) => (
        <button type="button" onClick={() => setTxId(t.id)} className="font-mono text-[13px] text-ink-muted hover:text-brand-500 hover:underline">
          {t.reference}
        </button>
      ),
    },
    { id: "amount", header: "Amount", cell: (t) => <span className="font-medium text-ink">{formatAmount(t.amount, t.currency)}</span> },
    { id: "status", header: "Status", cell: (t) => <TxStatusBadge status={t.status} /> },
    {
      id: "document",
      header: "Document",
      cell: (t) =>
        t.status === "successful" || t.status === "refunded" ? (
          <button type="button" onClick={() => openReceipt(t, receiptError)} className="inline-flex items-center gap-1.5 text-brand-500 hover:underline">
            <Printer className="size-4" aria-hidden /> Receipt
          </button>
        ) : (
          <span aria-label="No document">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      {back}

      <Card className="flex flex-wrap items-center gap-5 p-5 sm:p-6">
        <SolidAvatar name={sub.customer.name} className="size-16 text-2xl font-normal" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-[26px] font-medium">{sub.customer.name}</h1>
            <Badge tone="violet" className="rounded-full px-2.5 text-xs font-normal">{sub.planName}</Badge>
            <SubStatusBadge status={sub.status} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {[sub.customer.email, sub.memberCode, PROVIDER_LABEL[sub.provider]].filter(Boolean).join(" • ")}
          </p>
          {sub.customer.memberId && (
            <Link href={`/members/${sub.customer.memberId}`} className="mt-1 inline-flex items-center gap-1.5 text-sm text-brand-500 hover:underline">
              View member profile <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="lg" leftIcon={<ArrowLeftRight className="size-4" aria-hidden />} disabled={ended} onClick={() => setDialog("change")}>
            Change plan
          </Button>
          {sub.status === "scheduled_cancel" && (
            <Button variant="outline" size="lg" leftIcon={<Undo2 className="size-4" aria-hidden />} loading={withdraw.isPending} onClick={withdrawNow}>
              Withdraw cancellation
            </Button>
          )}
          {canCancel && (
            <Button variant="outline-danger" size="lg" onClick={() => setDialog("cancel")}>
              Cancel subscription
            </Button>
          )}
        </div>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Panel title="Current subscription">
          <DetailRows
            rows={[
              { label: "Plan", value: sub.planName },
              { label: "Price", value: `${formatAmount(sub.amount, sub.currency, false)} ${sub.currency} / ${per}` },
              { label: "Status", value: <SubStatusBadge status={sub.status} /> },
              { label: "Start date", value: formatDate(sub.startedAt) },
              { label: "Paid with", value: PROVIDER_LABEL[sub.provider] },
            ]}
          />
          <div className="mt-6">
            <DetailRows
              rows={[
                { label: "Current period", value: `${formatDayMonth(sub.periodStart)} — ${formatDate(sub.periodEnd)}` },
                {
                  label: "Next renewal",
                  value: sub.retryAt
                    ? `Retry on ${formatDate(sub.retryAt)}`
                    : sub.nextRenewalAt
                      ? formatDate(sub.nextRenewalAt)
                      : "None",
                },
                { label: "Grace period ends", value: sub.graceEndsAt ? formatDate(sub.graceEndsAt) : "—" },
                {
                  label: "Scheduled cancellation",
                  value: sub.cancelAt
                    ? `Access ends ${formatDate(sub.cancelAt)}${sub.cancelledBy ? ` • asked by ${sub.cancelledBy === "member" ? "the member" : "staff"}` : ""}`
                    : ended
                      ? sub.status === "expired"
                        ? "Expired"
                        : "Cancelled"
                      : "None",
                },
                ...(sub.scheduledChange
                  ? [{ label: "Scheduled plan change", value: `${sub.scheduledChange.planName} from ${formatDate(sub.scheduledChange.at)}` }]
                  : []),
              ]}
            />
          </div>
        </Panel>

        <Panel title="Subscription timeline">
          {sub.timeline.length === 0 && <p className="text-sm text-ink-muted">Nothing recorded yet.</p>}
          <Timeline
            items={sub.timeline.map((e) => ({
              id: e.id,
              tone: e.tone,
              title: e.title,
              detail: e.detail,
              meta: formatDateTime(e.at),
            }))}
          />
        </Panel>
      </div>

      <Panel
        title="Billing history"
        action={
          <Link
            href={`/payments/transactions?range=90d&search=${encodeURIComponent(sub.customer.email)}`}
            className="inline-flex items-center gap-1 text-sm text-brand-500 hover:underline"
          >
            View all transactions <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      >
        <DataTable columns={billingColumns} rows={sub.billing} getRowId={(t) => t.id} minWidth={640} emptyState="No payments yet." />
        <p className="mt-4 text-xs text-ink-muted">Select a reference to open its transaction details.</p>
      </Panel>

      <CancelSubscriptionDialog key={`cancel-${sub.status}`} sub={sub} open={dialog === "cancel"} onClose={() => setDialog(null)} />
      <ChangePlanDialog key={`change-${sub.planId}`} sub={sub} open={dialog === "change"} onClose={() => setDialog(null)} />
      <TransactionDrawer id={txId} onClose={() => setTxId(null)} />
    </div>
  );
}
