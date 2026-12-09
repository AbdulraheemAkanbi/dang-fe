'use client';

import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '@/lib/format';

export interface TrendPoint {
  label: string;
  value: number;
}

interface AreaTrendChartProps {
  data: readonly TrendPoint[];
  yTicks: readonly number[];
  height?: number;
  /** Used for the accessible description and tooltip, e.g. "Enrollments". */
  seriesLabel: string;
}

const BRAND = '#5f55ec';
const AXIS_TICK = { fill: '#8b909a', fontSize: 12 } as const;

export function AreaTrendChart({ data, yTicks, height = 280, seriesLabel }: AreaTrendChartProps) {
  const gradientId = useId();
  const max = Math.max(...yTicks);

  return (
    <div role="img" aria-label={`${seriesLabel} trend by month`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={[...data]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRAND} stopOpacity={0.12} />
              <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e5e7eb" strokeDasharray="4 4" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS_TICK} tickMargin={10} />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={AXIS_TICK}
            width={54}
            ticks={[...yTicks]}
            domain={[0, max]}
          />
          <Tooltip
            cursor={{ stroke: BRAND, strokeOpacity: 0.2 }}
            formatter={(value) => [formatNumber(Number(value)), seriesLabel]}
            contentStyle={{ borderRadius: 8, border: '1px solid #e8eaee', fontSize: 12 }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={BRAND}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
