"use client";

import { useId, useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatCompactMoney, formatNumber } from "@/lib/format";
import type { GrowthMetric, GrowthPoint } from "../types";

const TABS: { value: GrowthMetric; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "revenue", label: "Revenue" },
  { value: "engagements", label: "Engagements" },
  { value: "content", label: "Content" },
];

type SeriesKey = keyof Omit<GrowthPoint, "label">;
interface Series {
  key: SeriesKey;
  label: string;
  color: string;
}

const OVERVIEW: Series[] = [
  { key: "total", label: "Total", color: "#4044a8" },
  { key: "active", label: "Active Members", color: "#3fae6a" },
  { key: "signups", label: "New Sign ups", color: "#9b3fc4" },
];

/** Overview is the design's three lines; the other tabs plot the one number the API gives per month. */
const SERIES: Record<GrowthMetric, Series[]> = {
  overview: OVERVIEW,
  revenue: [{ key: "revenue", label: "Subscription revenue", color: "#d23fa8" }],
  engagements: [{ key: "engagements", label: "Engagements", color: "#8b5cf6" }],
  content: [{ key: "content", label: "Content published", color: "#3b6fd8" }],
};

const fmt = (key: SeriesKey, v: number) => (key === "revenue" ? formatCompactMoney(v, "NGN") : formatNumber(v));

const AXIS_TICK = { fill: "#8b909a", fontSize: 12 } as const;

interface TooltipPayload {
  dataKey?: unknown;
  value?: unknown;
}

function GrowthTooltip({ active, payload, label, series }: { active?: boolean; payload?: readonly TooltipPayload[]; label?: unknown; series: Series[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-md">
      <p className="mb-1.5 font-medium text-ink">{String(label)}</p>
      <ul className="space-y-1">
        {series.map((s) => {
          const entry = payload.find((p) => p.dataKey === s.key);
          if (!entry) return null;
          return (
            <li key={s.key} className="flex items-center gap-2 text-ink-muted">
              <span className="size-1.5 rounded-full" style={{ background: s.color }} />
              {s.label} : <span className="text-ink">{fmt(s.key, Number(entry.value))}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function CommunityGrowthCard({ growth }: { growth: GrowthPoint[] | undefined }) {
  const [metric, setMetric] = useState<GrowthMetric>("overview");
  const gradientId = useId();
  const data = growth;
  const series = SERIES[metric];
  const bar = metric === "overview" ? series[0] : undefined;
  const areas = metric === "overview" ? series.slice(1) : series;

  return (
    <Card>
      <CardHeader title="Community Growth" className="border-b border-line" />
      <div className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Growth metric" className="flex flex-wrap gap-2">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={metric === tab.value}
                onClick={() => setMetric(tab.value)}
                className={cn(
                  "h-8 rounded-md border px-2.5 text-xs transition-colors",
                  metric === tab.value
                    ? "border-brand-100 bg-brand-50 font-medium text-brand-500"
                    : "border-line bg-white text-ink hover:bg-surface-page"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <ul className="flex flex-wrap gap-4 text-xs text-ink-muted">
            {series.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </li>
            ))}
          </ul>
        </div>

        {!data ? (
          <Skeleton className="mt-4 h-[280px] rounded-lg" />
        ) : (
          <div role="img" aria-label={`Community growth by month: ${metric}`} className="mt-4 h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <defs>
                  {areas.map((s) => (
                    <linearGradient key={s.key} id={`${gradientId}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={s.color} stopOpacity={0.18} />
                      <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid vertical={false} stroke="#e5e7eb" strokeDasharray="4 4" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS_TICK} tickMargin={10} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={AXIS_TICK}
                  width={metric === "revenue" ? 64 : 48}
                  tickFormatter={(v: number) => (metric === "revenue" ? formatCompactMoney(v, "NGN") : formatNumber(v))}
                />
                <Tooltip cursor={{ fill: "rgb(102 96 224 / 0.06)" }} content={<GrowthTooltip series={series} />} />
                {bar && <Bar dataKey={bar.key} fill={bar.color} barSize={10} radius={[5, 5, 0, 0]} />}
                {[...areas].reverse().map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    stroke={s.color}
                    strokeWidth={2}
                    fill={`url(#${gradientId}-${s.key})`}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}
