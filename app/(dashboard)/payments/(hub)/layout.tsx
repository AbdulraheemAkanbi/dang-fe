import { connection } from "next/server";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { ExportReportButton } from "@/features/payments/components/export-report-button";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/payments", exact: true },
  { label: "Plans & Pricing", href: "/payments/plans" },
  { label: "Subscribers & Billing", href: "/payments/subscribers" },
  { label: "Transactions", href: "/payments/transactions" },
];

export default async function PaymentsHubLayout({ children }: { children: ReactNode }) {
  // Filters live in the URL (useSearchParams), so render per request instead of prerendering.
  // A <Suspense> boundary would also satisfy the build, but it held back hydration for ~20s here.
  await connection();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Revenue"
        description="Monitor revenue, subscriptions and payment activity across DANG."
        actions={<ExportReportButton />}
      />
      <TabNav items={TABS} ariaLabel="Payments sections" />
      {children}
    </div>
  );
}
