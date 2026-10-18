"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/format";

export interface AreaSeries<TRow extends { label: string }> {
  /** A numeric column of the row. */
  key: Exclude<keyof TRow, "label"> & string;
  label: string;
  color: string;
}

interface MultiAreaChartProps<TRow extends { label: string }> {
  data: readonly TRow[];
  series: readonly AreaSeries<TRow>[];
  yTicks: readonly number[];
  height?: number;
  ariaLabel: string;
}

const AXIS_TICK = { fill: "#8b909a", fontSize: 12 } as const;

export function MultiAreaChart<TRow extends { label: string }>({
  data,
  series,
  yTicks,
  height = 280,
  ariaLabel,
}: MultiAreaChartProps<TRow>) {
  const gradientId = useId();
  const max = Math.max(...yTicks);

  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={[...data]}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        >
          <defs>
            {series.map((s) => (
              <linearGradient
                key={s.key}
                id={`${gradientId}-${s.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={s.color} stopOpacity={0.14} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#e5e7eb"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={AXIS_TICK}
            tickMargin={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={AXIS_TICK}
            width={54}
            ticks={[...yTicks]}
            domain={[0, max]}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              formatNumber(value),
              name,
            ]}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid #e8eaee",
              fontSize: 12,
            }}
          />
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#${gradientId}-${s.key})`}
              activeDot={{ r: 4 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
