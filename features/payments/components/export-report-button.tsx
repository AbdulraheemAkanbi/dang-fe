"use client";

import { Download } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveFile } from "@/features/settings/components/audit-shared";
import { errorMessage } from "@/services/core/api-error";
import { paymentsService } from "@/services/payments.service";
import { useToastStore } from "@/stores/toast-store";
import { subscriberFiltersSchema, transactionFiltersSchema } from "../schemas/filters.schema";

/**
 * Server CSV for the tab you're on: Plans exports plans, Subscribers exports subscribers (with
 * their filters), everything else exports transactions (the Transactions filters, otherwise the
 * last 30 days). The API caps lists at 5,000 rows.
 */
export function ExportReportButton() {
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToastStore((s) => s.push);
  const [busy, setBusy] = useState(false);
  const query = Object.fromEntries(params.entries());
  const day = new Date().toISOString().slice(0, 10);

  const exportCsv = async () => {
    setBusy(true);
    try {
      if (pathname.startsWith("/payments/plans")) {
        saveFile(await paymentsService.exportPlans(), `dang-plans-${day}.csv`);
        toast({ tone: "success", title: "Plans exported" });
      } else if (pathname.startsWith("/payments/subscribers")) {
        saveFile(await paymentsService.exportSubscriptions(subscriberFiltersSchema.parse(query)), `dang-subscribers-${day}.csv`);
        toast({ tone: "success", title: "Subscribers exported", description: "Up to 5,000 rows, with the filters you picked." });
      } else {
        const filters = transactionFiltersSchema.parse(pathname.startsWith("/payments/transactions") ? query : {});
        saveFile(await paymentsService.exportTransactions(filters), `dang-transactions-${day}.csv`);
        toast({ tone: "success", title: "Report exported", description: "Up to 5,000 transactions." });
      }
    } catch (e) {
      toast({ tone: "error", title: "Couldn’t export the report", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size="lg" loading={busy} leftIcon={<Download className="size-4" aria-hidden />} onClick={() => void exportCsv()}>
      Export report
    </Button>
  );
}
