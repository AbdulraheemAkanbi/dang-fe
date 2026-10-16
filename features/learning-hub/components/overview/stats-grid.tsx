import { CalendarDays, SquarePlus, Users } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';
import { formatCompactMoney, formatNumber, formatPercent } from '@/lib/format';
import type { LearningStats } from '../../types';

export function StatsGrid({ stats }: { stats: LearningStats }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard label="Total Courses" value={formatNumber(stats.totalCourses.value)} icon={CalendarDays} tone="brand" trend={stats.totalCourses.trend} />
      <StatCard label="Published" value={formatNumber(stats.published.value)} icon={SquarePlus} tone="success" trend={stats.published.trend} />
      <StatCard label="Active Learners" value={formatNumber(stats.activeLearners.value)} icon={Users} tone="pink" trend={stats.activeLearners.trend} />
      <StatCard label="Completion Rate" value={formatPercent(stats.completionRate.value)} icon={SquarePlus} tone="success" trend={stats.completionRate.trend} />
      <StatCard
        label="Course Revenue"
        value={formatCompactMoney(stats.courseRevenue.value, stats.courseRevenue.currency)}
        icon={SquarePlus}
        tone="success"
        trend={stats.courseRevenue.trend}
      />
    </div>
  );
}

export function StatsGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <Card key={i} className="p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-8 w-20" />
          <Skeleton className="mt-6 h-3 w-32" />
        </Card>
      ))}
    </div>
  );
}
