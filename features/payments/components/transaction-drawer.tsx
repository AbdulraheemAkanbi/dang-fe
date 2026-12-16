"use client";

import { ExternalLink, Printer, RotateCcw, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { errorMessage } from "@/services/core/api-error";
import { paymentsService } from "@/services/payments.service";
import { useToastStore } from "@/stores/toast-store";
import { useRefund, useResolveRefund, useTransaction } from "../hooks/use-payments";
import { PROVIDER_LABEL, SOURCE_LABEL } from "../labels";
import type { Refund, Transaction } from "../types";
import { CURRENCY_SYMBOL, DetailRows, formatAmount, formatDateTime, SourceDot, TxStatusBadge } from "./shared";

/**
 * Opens the API's printable HTML receipt in a new tab. The route needs the bearer token, so the
 * HTML is fetched and shown from a blob URL. Call it inside the click so pop-up blockers allow it.
 */
export function openReceipt(tx: Pick<Transaction, "id" | "reference">, onError: (e: unknown) => void) {
  const tab = window.open("about:blank", "_blank");
  paymentsService
    .receipt(tx.id)
    .then((file) => {
      const url = URL.createObjectURL(new Blob([file.blob], { type: "text/html;charset=utf-8" }));
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener");
      // Give the tab time to load before freeing the blob.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    })
    .catch((e) => {
      tab?.close();
      onError(e);
    });
}

const REFUND_STATE: Record<Refund["state"], string> = { sent: "Sent", checking: "Checking with the provider", failed: "Refused by the provider", not_sent: "Not sent" };

function RefundDialog({ tx, open, onClose }: { tx: Transaction; open: boolean; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const refund = useRefund(tx.id);
  const left = tx.refundable ?? tx.amount;
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const parsed = amount.trim() === "" ? undefined : Number(amount.replace(/,/g, ""));
  const invalid = parsed !== undefined && (Number.isNaN(parsed) || parsed <= 0 || parsed > left);
  const full = parsed === undefined || parsed === left;

  return (
    <Dialog open={open} onClose={onClose} label="Refund payment" placement="center" dismissible={!refund.isPending} className="w-full max-w-[520px]">
      <form
        className="space-y-5 p-6 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (invalid || reason.trim().length < 3) return;
          refund.mutate(
            { amount: full ? undefined : parsed, reason },
            {
              onSuccess: (r) => {
                const checking = r.refunds.some((x) => x.state === "checking");
                toast({
                  tone: checking ? "warning" : "success",
                  title: checking ? "Refund sent, waiting on the provider" : "Refund sent",
                  description: checking
                    ? `${PROVIDER_LABEL[tx.provider]} hasn’t confirmed it yet. Check its dashboard, then settle it here.`
                    : `${formatAmount(parsed ?? left, tx.currency)} back to ${tx.customer.name}. She has been told.`,
                });
                onClose();
              },
              onError: (err) => toast({ tone: "error", title: "Couldn’t refund the payment", description: errorMessage(err) }),
            }
          );
        }}
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <RotateCcw className="size-6" aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-[22px] font-medium">Refund {tx.reference}?</h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
            The money goes back through {PROVIDER_LABEL[tx.provider]}. A full refund ends what it bought
            {tx.source === "membership" ? " (her current membership)" : tx.source === "event" ? " (the ticket)" : ""}; a part refund ends nothing.
          </p>
        </div>
        <label className="block text-[13px] font-medium text-ink">
          Amount ({tx.currency})
          <div className="relative mt-2">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-subtle">{CURRENCY_SYMBOL[tx.currency]}</span>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(left)} invalid={invalid} className="h-11 pl-7" />
          </div>
          <span className={`mt-1 block text-xs font-normal ${invalid ? "text-danger" : "text-ink-subtle"}`}>
            {invalid ? `Enter an amount up to ${formatAmount(left, tx.currency)}.` : `Leave empty to refund all that is left: ${formatAmount(left, tx.currency)}.`}
          </span>
        </label>
        <label className="block text-[13px] font-medium text-ink">
          Reason
          <Textarea className="mt-2" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Charged twice for the same renewal" />
        </label>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="lg" onClick={onClose} disabled={refund.isPending}>
            Keep the payment
          </Button>
          <Button type="submit" variant="danger" size="lg" loading={refund.isPending} disabled={invalid || reason.trim().length < 3}>
            Refund {full ? "all" : formatAmount(parsed ?? 0, tx.currency)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function RefundRow({ tx, r, owner }: { tx: Transaction; r: Refund; owner: boolean }) {
  const toast = useToastStore((s) => s.push);
  const resolve = useResolveRefund(tx.id);
  const unsettled = r.state === "checking" || (r.state === "sent" && !r.recorded);
  const settle = (outcome: "SENT" | "NOT_SENT") =>
    resolve.mutate(
      { refundId: r.id, outcome },
      {
        onSuccess: () =>
          toast({ tone: "success", title: outcome === "SENT" ? "Refund recorded" : "Refund released", description: outcome === "SENT" ? undefined : "You can start a new refund." }),
        onError: (e) => toast({ tone: "error", title: "Couldn’t settle the refund", description: errorMessage(e) }),
      }
    );
  return (
    <li className="rounded-lg bg-surface-page p-3 text-[13px]">
      <div className="flex items-start justify-between gap-3">
        <span>
          <span className="block font-medium text-ink">{formatAmount(r.amount, tx.currency)}</span>
          <span className="block text-xs text-ink-muted">
            {formatDateTime(r.at)}
            {r.by ? ` • ${r.by}` : ""}
          </span>
        </span>
        <span className={`text-xs ${unsettled ? "text-[#b7791f]" : r.state === "sent" ? "text-success" : "text-ink-muted"}`}>
          {r.state === "sent" && !r.recorded ? "Sent, not recorded" : REFUND_STATE[r.state]}
        </span>
      </div>
      {r.reason && <p className="mt-1.5 text-xs text-ink-muted">“{r.reason}”</p>}
      {unsettled && owner && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted">Checked {PROVIDER_LABEL[tx.provider]}’s dashboard?</span>
          <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => settle("SENT")}>
            It was sent
          </Button>
          <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => settle("NOT_SENT")}>
            It wasn’t sent
          </Button>
        </div>
      )}
    </li>
  );
}

export function TransactionDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: tx, isPending, isError, error } = useTransaction(id);
  const toast = useToastStore((s) => s.push);
  const owner = useCurrentAdmin().data?.role === "SUPER_ADMIN";
  const [refunding, setRefunding] = useState(false);
  const canRefund = owner && tx && (tx.status === "successful" || tx.status === "refunded") && (tx.refundable ?? (tx.status === "successful" ? tx.amount : 0)) > 0 && !tx.refundNeedsChecking;
  const hasReceipt = tx && (tx.status === "successful" || tx.status === "refunded");

  return (
    <Dialog open={id !== null} onClose={onClose} label="Transaction details" placement="right" className="w-full max-w-[440px]">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-heading text-lg font-medium">Transaction details</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-ink hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {isPending && id ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-40" />
              <Skeleton className="h-64" />
            </div>
          ) : isError || !tx ? (
            <p className="py-10 text-center text-sm text-ink-muted">{errorMessage(error) || "This transaction couldn’t be loaded."}</p>
          ) : (
            <>
              <p className="font-mono text-xs text-ink-muted">{tx.reference}</p>
              <div className="mt-1 flex items-center gap-3">
                <p className="font-heading text-[28px] font-medium">{formatAmount(tx.amount, tx.currency)}</p>
                <TxStatusBadge status={tx.status} />
              </div>
              {tx.failureReason && (
                <p className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-danger">
                  {PROVIDER_LABEL[tx.provider]}: {tx.failureReason}
                </p>
              )}
              {tx.refundNeedsChecking && (
                <p className="mt-3 flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-[#9a6b12]">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  A refund is waiting on {PROVIDER_LABEL[tx.provider]}. {owner ? "Check its dashboard, then settle it below." : "The Owner can settle it."}
                </p>
              )}
              <div className="mt-4">
                <DetailRows
                  rows={[
                    {
                      label: "Customer",
                      value: tx.customer.memberId ? (
                        <Link href={`/members/${tx.customer.memberId}`} className="text-brand-500 hover:underline">
                          {tx.customer.name}
                          <span className="block text-xs text-ink-muted">{tx.customer.email}</span>
                        </Link>
                      ) : (
                        <span>
                          {tx.customer.name}
                          <span className="block text-xs text-ink-muted">{tx.customer.email}</span>
                        </span>
                      ),
                    },
                    { label: "Source", value: <SourceDot source={tx.source} label={SOURCE_LABEL[tx.source]} /> },
                    { label: "Item", value: tx.itemDetail && tx.itemDetail !== tx.item ? `${tx.item} • ${tx.itemDetail}` : tx.item },
                    { label: "Provider", value: PROVIDER_LABEL[tx.provider] },
                    ...(tx.providerReference ? [{ label: "Provider reference", value: <span className="font-mono text-xs">{tx.providerReference}</span> }] : []),
                    { label: "Method", value: tx.method },
                    { label: tx.status === "failed" ? "Attempted on" : "Paid on", value: formatDateTime(tx.paidAt) },
                    ...(tx.fee !== undefined && (tx.status === "successful" || tx.status === "refunded")
                      ? [
                          { label: "Provider fee", value: formatAmount(tx.fee, tx.currency) },
                          { label: "Net", value: formatAmount(tx.amount - tx.fee, tx.currency) },
                        ]
                      : []),
                    ...(tx.refundable !== undefined && tx.refunds.length > 0 ? [{ label: "Still refundable", value: formatAmount(tx.refundable, tx.currency) }] : []),
                  ]}
                />
              </div>
              {tx.refunds.length > 0 && (
                <div className="mt-5">
                  <p className="text-[13px] font-medium text-ink">Refunds</p>
                  <ul className="mt-2 space-y-2">
                    {tx.refunds.map((r) => (
                      <RefundRow key={r.id} tx={tx} r={r} owner={owner} />
                    ))}
                  </ul>
                </div>
              )}
              {tx.subscriptionId && (
                <Link href={`/payments/subscribers/${tx.subscriptionId}`} onClick={onClose} className="mt-4 inline-flex items-center gap-1.5 text-sm text-brand-500 hover:underline">
                  Open subscription <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              )}
            </>
          )}
        </div>
        {tx && (hasReceipt || canRefund) && (
          <div className="flex gap-3 border-t border-line px-5 py-4">
            {hasReceipt && (
              <Button
                variant="outline"
                className="flex-1"
                leftIcon={<Printer className="size-4" aria-hidden />}
                onClick={() => openReceipt(tx, (e) => toast({ tone: "error", title: "Couldn’t open the receipt", description: errorMessage(e) }))}
              >
                Receipt
              </Button>
            )}
            {canRefund && (
              <Button variant="outline-danger" className="flex-1" leftIcon={<RotateCcw className="size-4" aria-hidden />} onClick={() => setRefunding(true)}>
                Refund
              </Button>
            )}
          </div>
        )}
        {tx && <RefundDialog key={`${tx.id}-${refunding}`} tx={tx} open={refunding} onClose={() => setRefunding(false)} />}
      </div>
    </Dialog>
  );
}
