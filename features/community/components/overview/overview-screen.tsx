"use client";

import {
  ChevronRight,
  Layers,
  MessageSquare,
  SquarePlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  MultiAreaChart,
  type AreaSeries,
} from "../../../../components/ui/multi-area-chart"
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { formatNumber, formatRelativeShort } from "@/lib/format";
import { useCommunityOverview } from "../../hooks/use-community";
import type { ActivityPoint, OverviewStat } from "../../type";

const STAT_ICONS: Readonly<
  Record<
    OverviewStat["id"],
    { icon: LucideIcon; tone: "brand" | "success" | "pink" }
  >
> = {
  total: { icon: Layers, tone: "brand" },
  active: { icon: SquarePlus, tone: "success" },
  members: { icon: Users, tone: "pink" },
  posts: { icon: MessageSquare, tone: "success" },
};

type SeriesView = "both" | "posts" | "replies";
const VIEW_OPTIONS = [
  { value: "both", label: "Both" },
  { value: "posts", label: "Posts" },
  { value: "replies", label: "Replies" },
] as const satisfies readonly { value: SeriesView; label: string }[];

const ALL_SERIES: readonly AreaSeries<ActivityPoint>[] = [
  { key: "posts", label: "Posts", color: "#5f55ec" },
  { key: "replies", label: "Replies", color: "#6f9c78" },
];

function OverviewSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-24" />
          </Card>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <Skeleton className="h-[360px]" />
        </Card>
        <Card className="p-5">
          <Skeleton className="h-[360px]" />
        </Card>
      </div>
      <Card className="p-5">
        <Skeleton className="h-64" />
      </Card>
    </div>
  );
}

export function CommunityOverviewScreen() {
  const { data, isPending, isError, refetch } = useCommunityOverview();
  const [view, setView] = useState<SeriesView>("both");

  if (isPending) return <OverviewSkeleton />;
  if (isError) {
    return (
      <Card className="p-10 text-center text-sm text-ink-muted">
        Couldn’t load the overview.{" "}
        <button
          type="button"
          onClick={() => void refetch()}
          className="font-medium text-brand-500 hover:underline"
        >
          Try again
        </button>
      </Card>
    );
  }

  const series =
    view === "both" ? ALL_SERIES : ALL_SERIES.filter((s) => s.key === view);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {data.stats.map((stat) => (
          <StatCard
            key={stat.id}
            label={stat.label}
            value={formatNumber(stat.value)}
            icon={STAT_ICONS[stat.id].icon}
            tone={STAT_ICONS[stat.id].tone}
            trend={stat.trend}
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Space Activity Trends"
            className="border-b border-line"
            action={
              <SegmentedControl
                ariaLabel="Series"
                value={view}
                onChange={setView}
                options={VIEW_OPTIONS}
              />
            }
          />
          <div className="px-3 pb-4 pt-5">
            <ul className="mb-3 flex items-center gap-4 px-3 text-xs text-ink-muted">
              {series.map((s) => (
                <li key={s.key} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="size-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </li>
              ))}
            </ul>
            <MultiAreaChart
              ariaLabel="Posts and replies per month"
              data={data.activity}
              series={series}
              yTicks={[0, 2500, 5000, 7500, 10000]}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Most Active Spaces"
            className="border-b border-line"
          />
          <ul className="divide-y divide-line">
            {data.mostActive.map((space) => (
              <li key={space.id}>
                <Link
                  href={`/community/spaces/${space.id}`}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-surface-page/60"
                >
                  <Image
                    src={space.coverUrl} unoptimized={!space.coverUrl.startsWith("/")}
                    alt=""
                    width={52}
                    height={52}
                    className="size-[52px] rounded-lg object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {space.name}
                    </span>
                    <span className="block text-xs text-ink-muted">
                      {formatNumber(space.memberCount)} members
                    </span>
                    <span className="block text-xs text-ink-subtle">
                      {space.newPosts} new posts ·{" "}
                      {formatRelativeShort(space.lastActivityAt)} ago
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-ink" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent Space Activities"
          className="border-b border-line"
        />
        <ul className="divide-y divide-line">
          {data.recent.map((a) => (
            <li key={a.id}>
              <Link
                href={`/community/spaces/${a.space.id}`}
                className="flex items-center gap-4 px-5 py-4 hover:bg-surface-page/60"
              >
                <Avatar name={a.actorName} className="size-11" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block">
                    <span className="font-medium">{a.actorName}</span>{" "}
                    <span className="text-ink-muted">{a.action}</span>{" "}
                    <span className="text-brand-500">{a.space.name}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-ink-muted">
                    {a.excerpt}
                  </span>
                </span>
                <span className="text-sm text-ink-subtle">
                  {formatRelativeShort(a.at)}
                </span>
                <ChevronRight className="size-4 text-ink-subtle" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
