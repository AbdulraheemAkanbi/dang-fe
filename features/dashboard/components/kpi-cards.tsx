import { CalendarDays, UsersRound, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatCompactMoney, formatNumber } from "@/lib/format";
import type { GrowthPoint, Kpi, KpiId, KpiTone } from "../types";

const TONES: Record<KpiTone, { tile: string; stroke: string }> = {
  blue: { tile: "bg-[#3b6fd8]", stroke: "#3b6fd8" },
  orange: { tile: "bg-[#ec6a2c]", stroke: "#ec6a2c" },
  purple: { tile: "bg-[#8b5cf6]", stroke: "#8b5cf6" },
  pink: { tile: "bg-[#d23fa8]", stroke: "#d23fa8" },
};

const ICONS: Partial<Record<KpiId, LucideIcon>> = {
  "total-members": CalendarDays,
  "active-members": CalendarDays,
  engagement: UsersRound,
  revenue: CalendarDays,
};

/** Edge-to-edge filled trend line at the bottom of each KPI card. Decorative. */
function AreaTrend({ values, color }: { values: readonly number[]; color: string }) {
  const id = useId();
  if (values.length < 2) return <div aria-hidden className="h-14" />;
  const w = 240;
  const h = 56;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * w,
    y: 6 + (1 - (v - min) / span) * (h - 12),
  }));
  const line = pts.reduce((d, p, i) => {
    const prev = pts[i - 1];
    if (!prev) return `M ${p.x} ${p.y}`;
    const mx = (prev.x + p.x) / 2;
    return `${d} C ${mx} ${prev.y}, ${mx} ${p.y}, ${p.x} ${p.y}`;
  }, "");
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L ${w} ${h} L 0 ${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function formatKpi(kpi: Kpi): string {
  return kpi.id === "revenue" ? formatCompactMoney(kpi.value, "NGN") : formatNumber(kpi.value);
}

/** The month-by-month line behind each card, from the growth chart when the KPI has no trend of its own. */
const GROWTH_KEY: Partial<Record<KpiId, keyof Omit<GrowthPoint, "label">>> = {
  "total-members": "total",
  "new-members": "signups",
  "active-members": "active",
  engagement: "engagements",
  revenue: "revenue",
};

function trendOf(kpi: Kpi, growth: GrowthPoint[] | undefined): number[] {
  if (kpi.trend.length > 1) return kpi.trend;
  const key = GROWTH_KEY[kpi.id];
  const month = new Date().getUTCMonth();
  return key && growth ? growth.slice(0, month + 1).map((p) => p[key]) : [];
}

export function KpiCards({ kpis, growth, loading }: { kpis: Kpi[] | undefined; growth?: GrowthPoint[]; loading: boolean }) {
  if (loading || !kpis)
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[140px] rounded-card" />
        ))}
      </div>
    );

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => {
        const tone = TONES[kpi.tone];
        const Icon = ICONS[kpi.id] ?? CalendarDays;
        const up = kpi.changePercent >= 0;
        return (
          <Card key={kpi.id} className="overflow-hidden">
            <div className="flex items-start gap-3 px-4 pt-4">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg text-white", tone.tile)}>
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-ink">{kpi.label}</p>
                <p className="mt-0.5 text-2xl font-semibold tracking-tight">{formatKpi(kpi)}</p>
              </div>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                  up ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
                )}
              >
                {up ? "+" : ""}
                {kpi.changePercent}%
              </span>
            </div>
            <AreaTrend values={trendOf(kpi, growth)} color={tone.stroke} />
          </Card>
        );
      })}
    </div>
  );
}
