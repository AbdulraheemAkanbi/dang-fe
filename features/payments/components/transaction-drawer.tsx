"use client";

import { Download, ExternalLink, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PROVIDER_LABEL, SOURCE_LABEL } from "../data/mock";
import { useTransaction } from "../hooks/use-payments";
import type { Transaction } from "../types";
import { DetailRows, formatAmount, formatDateTime, SourceDot, TxStatusBadge } from "./shared";

/** Plain-text receipt; a branded PDF needs the backend. */
export function downloadReceipt(tx: Transaction) {
  const lines = [
    "DANG — Payment receipt",
    "",
    `Reference:  ${tx.reference}`,
    `Date:       ${formatDateTime(tx.paidAt)} (WAT)`,
    `Customer:   ${tx.customer.name} <${tx.customer.email}>`,
    `Item:       ${tx.item} (${tx.itemDetail})`,
    `Amount:     ${formatAmount(tx.amount, tx.currency)}`,
    `Paid with:  ${PROVIDER_LABEL[tx.provider]} • ${tx.method}`,
    `Status:     ${tx.status}`,
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `receipt-${tx.reference}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function TransactionDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: tx, isPending, isError } = useTransaction(id);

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
            <p className="py-10 text-center text-sm text-ink-muted">This transaction couldn’t be loaded.</p>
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
              <div className="mt-4">
                <DetailRows
                  rows={[
                    {
                      label: "Customer",
                      value: (
                        <Link href={`/members/${tx.customer.memberId}`} className="text-brand-500 hover:underline">
                          {tx.customer.name}
                          <span className="block text-xs text-ink-muted">{tx.customer.email}</span>
                        </Link>
                      ),
                    },
                    { label: "Source", value: <SourceDot source={tx.source} label={SOURCE_LABEL[tx.source]} /> },
                    { label: "Item", value: `${tx.item} • ${tx.itemDetail}` },
                    { label: "Provider", value: PROVIDER_LABEL[tx.provider] },
                    { label: "Method", value: tx.method },
                    { label: "Paid on", value: formatDateTime(tx.paidAt) },
                    ...(tx.status === "successful" || tx.status === "refunded"
                      ? [
                          { label: "Provider fee", value: formatAmount(tx.fee, tx.currency) },
                          {
                            label: tx.status === "refunded" ? "Refunded" : "Net",
                            value: formatAmount(tx.status === "refunded" ? tx.amount : tx.amount - tx.fee, tx.currency),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
              {tx.subscriptionId && (
                <Link
                  href={`/payments/subscribers/${tx.subscriptionId}`}
                  onClick={onClose}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm text-brand-500 hover:underline"
                >
                  Open subscription <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              )}
            </>
          )}
        </div>
        {tx?.status === "successful" && (
          <div className="border-t border-line px-5 py-4">
            <Button variant="outline" className="w-full" leftIcon={<Download className="size-4" aria-hidden />} onClick={() => downloadReceipt(tx)}>
              Download receipt
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
