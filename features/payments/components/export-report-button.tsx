"use client";

import { Download } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToastStore } from "@/stores/toast-store";
import { paymentsService } from "../api/payments.service";
import { transactionFiltersSchema } from "../schemas/filters.schema";

/** Downloads transactions as CSV: the Transactions tab's current filters, otherwise the last 30 days. */
export function ExportReportButton() {
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToastStore((s) => s.push);
  const [busy, setBusy] = useState(false);

  const exportCsv = async () => {
    setBusy(true);
    try {
      const filters = transactionFiltersSchema.parse(
        pathname.startsWith("/payments/transactions")
          ? Object.fromEntries(params.entries())
          : {}
      );
      const csv = await paymentsService.exportTransactions(filters);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `dang-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ tone: "success", title: "Report exported", description: `${csv.split("\n").length - 1} transactions` });
    } catch {
      toast({ tone: "error", title: "Couldn’t export the report", description: "Please try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="lg"
      loading={busy}
      leftIcon={<Download className="size-4" aria-hidden />}
      onClick={() => void exportCsv()}
    >
      Export report
    </Button>
  );
}
