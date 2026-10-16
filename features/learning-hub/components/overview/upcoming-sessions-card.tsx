import { ArrowRight, CalendarDays, Radio } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { formatSessionDate } from '@/lib/format';
import type { LiveSession, SessionStatus } from '../../types';
import { CourseThumbnail } from '../course-thumbnail';

function StatusPill({ status }: { status: SessionStatus }) {
  return status === 'live' ? (
    <Badge tone="danger" className="border border-danger/30 uppercase tracking-wide">
      <Radio className="size-3" aria-hidden /> Live
    </Badge>
  ) : (
    <Badge tone="neutral">
      <CalendarDays className="size-3" aria-hidden /> Upcoming
    </Badge>
  );
}

export function UpcomingSessionsCard({ sessions }: { sessions: readonly LiveSession[] }) {
  return (
    <Card className="min-w-0 xl:col-span-2">
      <CardHeader title="Upcoming Live Sessions" />
      <ul className="px-5 pb-3">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-center gap-4 border-t border-line py-3.5 first:border-0">
            <CourseThumbnail src={session.thumbnailUrl} className="size-[68px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium">{session.title}</p>
              <p className="mt-0.5 truncate text-[13px] text-ink-muted">{session.courseTitle}</p>
              <p className="mt-1.5 flex items-center gap-2 text-[13px] text-ink-muted">
                <CalendarDays className="size-4 shrink-0" aria-hidden />
                <time dateTime={session.startsAt}>{formatSessionDate(session.startsAt)}</time>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusPill status={session.status} />
              <Link href={`/events/${session.id}`} aria-label={`Open ${session.title}`} className="text-ink hover:text-brand-500">
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
