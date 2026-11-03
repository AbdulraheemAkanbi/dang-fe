import { TrendingUp, TrendingDown, type LucideIcon } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Card } from './card';
import { Skeleton } from './skeleton';
import { cn } from '@/lib/cn';
import type { Trend } from '@/types/common';

const iconTile = cva('flex size-12 items-center justify-center rounded-lg text-white', {
  variants: {
    tone: {
      brand: 'bg-brand-500',
      success: 'bg-success-accent',
      pink: 'bg-pink-accent',
      warning: 'bg-[#f0a30a]',
    },
  },
  defaultVariants: { tone: 'brand' },
});

interface StatCardProps extends VariantProps<typeof iconTile> {
  label: string;
  value: string;
  icon: LucideIcon;
  trend?: Trend;
  /** Replaces the "+12%" text, e.g. "+6" or "+2 queued". Direction still comes from `trend`. */
  trendText?: string;
  loading?: boolean;
}

export function StatCard({ label, value, icon: Icon, tone, trend, trendText, loading }: StatCardProps) {
  const positive = (trend?.changePercent ?? 0) >= 0;
  const TrendIcon = positive ? TrendingUp : TrendingDown;

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-ink-muted">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-9 w-24" />
          ) : (
            <p className="mt-2 text-[28px] font-medium leading-9 tracking-tight">{value}</p>
          )}
        </div>
        <span className={iconTile({ tone })}>
          <Icon className="size-5" aria-hidden />
        </span>
      </div>
      {trend && (
        <p className="mt-5 flex items-center gap-1.5 text-xs text-ink-muted">
          <span
            className={cn('inline-flex items-center gap-1', positive ? 'text-success' : 'text-danger')}
          >
            <TrendIcon className="size-3.5" aria-hidden />
            {trendText ?? `${positive ? '+' : ''}${trend.changePercent}%`}
          </span>
          {trend.periodLabel}
        </p>
      )}
    </Card>
  );
}
