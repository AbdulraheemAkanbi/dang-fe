"use client";

import { CalendarDays, SquarePlus, UsersRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { formatNumber, formatPercent } from "@/lib/format";
import { useLifestyleStats } from "../hooks/use-lifestyle";

export function LifestyleStats() {
  const { data } = useLifestyleStats();

  if (!data)
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-3 h-8 w-20" />
            <Skeleton className="mt-6 h-3 w-32" />
          </Card>
        ))}
      </div>
    );

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Active & Upcoming drops" value={formatNumber(data.activeDrops.value ?? 0)} icon={CalendarDays} tone="brand" trend={data.activeDrops.trend} />
      <StatCard label="Pending Tester applications" value={formatNumber(data.pendingApplications.value ?? 0)} icon={SquarePlus} tone="success" trend={data.pendingApplications.trend} />
      <StatCard label="Active Testers" value={formatNumber(data.activeTesters.value ?? 0)} icon={UsersRound} tone="pink" trend={data.activeTesters.trend} />
      <StatCard label="Tester Feedbacks" value={data.feedbackRate.value === null ? "—" : formatPercent(data.feedbackRate.value)} icon={SquarePlus} tone="success" trend={data.feedbackRate.trend} trendText={`${data.feedbackRate.trend.changePercent >= 0 ? "+" : ""}${data.feedbackRate.trend.changePercent} pts`} />
    </div>
  );
}
