"use client";

import { useId } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SOURCE_LABEL } from "../labels";
import type { PayCurrency, RevenuePoint, RevenueSource } from "../types";
import { CURRENCY_SYMBOL, formatAmount, SOURCE_COLOR } from "./shared";

const AXIS_TICK = { fill: "#8b909a", fontSize: 11 } as const;
const SOURCES: readonly RevenueSource[] = ["membership", "course", "event", "other"];

/** Round the y-axis up to a tidy step so ticks read ₦0 / ₦200K / ₦400K … */
function ticksFor(max: number): number[] {
  const steps = [10, 50, 100, 250, 500, 1_000, 5_000, 10_000, 25_000, 50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000];
  const step = steps.find((s) => s * 4 >= max) ?? 10_000_000;
  return [0, step, step * 2, step * 3, step * 4];
}

/** ₦0, ₦200K, ₦1.5M — no trailing zeros. */
const axisLabel = (sym: string) => (v: number): string => {
  if (v === 0) return `${sym}0`;
  if (v >= 1_000_000) return `${sym}${Number((v / 1_000_000).toFixed(1))}M`;
  if (v < 1_000) return `${sym}${v}`;
  return `${sym}${Number((v / 1_000).toFixed(1))}K`;
};

function ChartTooltip({
  active,
  payload,
  label,
  currency = "NGN",
}: {
  currency?: PayCurrency;
  active?: boolean;
  payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown; color?: string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-card">
      <p className="mb-1 font-medium text-ink">{label}</p>
      {payload.map((p) => {
        const key = String(p.dataKey) as RevenueSource | "total";
        return (
          <p key={key} className="flex items-center gap-2 text-ink-muted">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            {key === "total" ? "Revenue" : SOURCE_LABEL[key]}
            <span className="ml-auto pl-4 font-medium text-ink">{formatAmount(Number(p.value), currency)}</span>
          </p>
        );
      })}
    </div>
  );
}

export function RevenueTrendChart({
  data,
  mode,
  currency = "NGN",
}: {
  data: readonly RevenuePoint[];
  mode: "overall" | "source";
  currency?: PayCurrency;
}) {
  // "Other" only gets a line when there is any.
  const sources = SOURCES.filter((s) => s !== "other" || data.some((d) => d.other > 0));
  const id = useId().replace(/:/g, "");
  const max = Math.max(
    1,
    ...data.map((d) => (mode === "overall" ? d.total : Math.max(d.membership, d.course, d.event, d.other)))
  );
  const ticks = ticksFor(max);
  const every = Math.max(0, Math.ceil(data.length / 10) - 1);

  return (
    <div
      role="img"
      aria-label={`Revenue trend, ${mode === "overall" ? "total" : "by source"}, ${data[0]?.label ?? ""} to ${data.at(-1)?.label ?? ""}`}
      className="h-[290px]"
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={[...data]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SOURCE_COLOR.membership} stopOpacity={0.14} />
              <stop offset="100%" stopColor={SOURCE_COLOR.membership} stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#eef0f3" strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            interval={every}
            tickMargin={10}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks.at(-1) ?? max]}
            tickFormatter={axisLabel(CURRENCY_SYMBOL[currency])}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ stroke: "#cfccf7" }} />
          {mode === "overall" ? (
            <Area
              type="linear"
              dataKey="total"
              stroke={SOURCE_COLOR.membership}
              strokeWidth={2}
              fill={`url(#${id}-fill)`}
              isAnimationActive={false}
            />
          ) : (
            sources.map((s) =>
              s === "membership" ? (
                <Area
                  key={s}
                  type="linear"
                  dataKey={s}
                  stroke={SOURCE_COLOR[s]}
                  strokeWidth={2}
                  fill={`url(#${id}-fill)`}
                  isAnimationActive={false}
                />
              ) : (
                <Line
                  key={s}
                  type="linear"
                  dataKey={s}
                  stroke={SOURCE_COLOR[s]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              )
            )
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
