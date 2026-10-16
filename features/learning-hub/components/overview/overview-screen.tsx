'use client';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useLearningOverview } from '../../hooks/use-learning-hub';
import { EnrollmentTrendCard } from './enrollment-trend-card';
import { LearningProgressCard } from './learning-progress-card';
import { StatsGrid, StatsGridSkeleton } from './stats-grid';
import { TopCoursesCard } from './top-courses-card';
import { UpcomingSessionsCard } from './upcoming-sessions-card';

function OverviewSkeleton() {
  return (
    <div className="space-y-5">
      <StatsGridSkeleton />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2"><Skeleton className="h-[320px]" /></Card>
        <Card className="p-5"><Skeleton className="h-[320px]" /></Card>
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3"><Skeleton className="h-[360px]" /></Card>
        <Card className="p-5 xl:col-span-2"><Skeleton className="h-[360px]" /></Card>
      </div>
    </div>
  );
}

export function OverviewScreen() {
  const { data, isPending, isError, refetch } = useLearningOverview();

  if (isPending) return <OverviewSkeleton />;
  if (isError) {
    return (
      <Card className="p-10 text-center text-sm text-ink-muted">
        Couldn’t load the overview.{' '}
        <button type="button" onClick={() => void refetch()} className="font-medium text-brand-500 hover:underline">
          Try again
        </button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <StatsGrid stats={data.stats} />
      <div className="grid gap-5 lg:grid-cols-3">
        <EnrollmentTrendCard data={data.enrollmentTrend} />
        <LearningProgressCard progress={data.progress} />
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <TopCoursesCard courses={data.topCourses} />
        <UpcomingSessionsCard sessions={data.upcomingSessions} />
      </div>
    </div>
  );
}
