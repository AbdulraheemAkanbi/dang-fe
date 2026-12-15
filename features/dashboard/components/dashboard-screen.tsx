"use client";

import { StartingSoonCard } from "@/features/reminders/components/starting-soon-card";
import { CalendarDays, ChevronDown, FileDown, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { CURRENT_ADMIN } from "@/config/current-admin";
import { formatDayMonthYear } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useDashboardKpis, useGrowth, useNeedsAttention, useRecentActivity, useTopSpaces } from "../hooks/use-dashboard";
import type { Kpi } from "../types";
import { ActiveSpaces, RecentActivities } from "./activity-and-spaces";
import { CalendarCard } from "./calendar-card";
import { CommunityGrowthCard } from "./community-growth-card";
import { KpiCards } from "./kpi-cards";
import { MembersCard } from "./members-card";
import { NeedsAttention } from "./needs-attention";
import { QuickActions } from "./quick-actions";

const RANGES = [
  { id: "7d", label: "Last 7 days", days: 7 },
  { id: "30d", label: "Last 30 days", days: 30 },
  { id: "90d", label: "Last 90 days", days: 90 },
  { id: "365d", label: "Last 12 months", days: 365 },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

function rangeFor(id: RangeId): { from: string; to: string } {
  const days = RANGES.find((r) => r.id === id)?.days ?? 30;
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  return { from: from.toISOString(), to: to.toISOString() };
}

function downloadCsv(kpis: Kpi[], range: { from: string; to: string }): void {
  const lines = [
    ["Metric", "Value", "Change %"],
    ...kpis.map((k) => [k.label, String(k.value), String(k.changePercent)]),
  ];
  const csv = lines.map((row) => row.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `dang-dashboard-${range.from.slice(0, 10)}-to-${range.to.slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DashboardScreen() {
  const push = useToastStore((s) => s.push);
  const [rangeId, setRangeId] = useState<RangeId>("30d");
  const range = useMemo(() => rangeFor(rangeId), [rangeId]);
  const kpis = useDashboardKpis(range);
  const attention = useNeedsAttention();
  const growth = useGrowth(new Date(range.to).getUTCFullYear());
  const activity = useRecentActivity();
  const spaces = useTopSpaces(range);
  const data = kpis.data;
  const failed = [kpis, attention, growth, activity, spaces].filter((q) => q.isError);
  const retry = () => failed.forEach((q) => q.refetch());
  const firstName = CURRENT_ADMIN.name.split(" ")[0];

  const toolbarButton =
    "inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page";

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Here's what is happening in DANG today."
        actions={
          <div className="flex flex-wrap gap-3">
            <DropdownMenu
              label="Export dashboard"
              triggerClassName={toolbarButton}
              trigger={
                <>
                  <FileDown className="size-4" aria-hidden /> Export <ChevronDown className="size-4" aria-hidden />
                </>
              }
              items={[
                {
                  id: "csv",
                  label: "Export as CSV",
                  icon: <FileDown className="size-4" />,
                  disabled: !data,
                  onSelect: () => {
                    if (!data) return;
                    downloadCsv(data.kpis, range);
                    push({ tone: "success", title: "Dashboard exported" });
                  },
                },
                { id: "pdf", label: "Print / Save as PDF", icon: <FileText className="size-4" />, onSelect: () => window.print() },
              ]}
            />
            <DropdownMenu
              label="Date range"
              triggerClassName={toolbarButton}
              trigger={
                <>
                  <CalendarDays className="size-4" aria-hidden />
                  {formatDayMonthYear(range.from)} - {formatDayMonthYear(range.to)}
                </>
              }
              items={RANGES.map((r) => ({ id: r.id, label: r.label, onSelect: () => setRangeId(r.id) }))}
            />
          </div>
        }
      />

      {failed.length > 0 && (
        <div role="alert" className="flex items-center justify-between rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
          Couldn&apos;t load part of the dashboard.
          <button type="button" onClick={retry} className="font-medium underline">
            Retry
          </button>
        </div>
      )}

      <KpiCards kpis={data?.kpis.filter((k) => k.id !== "new-members")} growth={growth.data} loading={kpis.isLoading} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <NeedsAttention items={attention.data} />
          <CommunityGrowthCard growth={growth.data} />
        </div>
        <CalendarCard />
      </div>

      <QuickActions />

      <StartingSoonCard />

      <div className="grid gap-5 xl:grid-cols-2 xl:gap-[24px]">
        <RecentActivities activities={activity.data} />
        <ActiveSpaces spaces={spaces.data} />
      </div>

      <MembersCard />
    </div>
  );
}
