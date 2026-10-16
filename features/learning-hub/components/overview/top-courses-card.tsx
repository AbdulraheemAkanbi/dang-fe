import { Eye } from 'lucide-react';
import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatNumber, formatPercent } from '@/lib/format';
import type { CoursePerformance } from '../../types';
import { CourseThumbnail } from '../course-thumbnail';

const columns: DataTableColumn<CoursePerformance>[] = [
  { id: 'rank', header: 'Rank', cell: (_row, index) => index + 1, className: 'w-16' },
  {
    id: 'course',
    header: 'Course',
    cell: (row) => (
      <div className="flex items-center gap-3">
        <CourseThumbnail src={row.thumbnailUrl} className="size-12" />
        <span className="max-w-[160px] text-[15px] font-medium leading-snug text-ink">{row.title}</span>
      </div>
    ),
  },
  { id: 'category', header: 'Category', cell: (row) => row.category },
  { id: 'enrollments', header: 'Enrollments', cell: (row) => formatNumber(row.enrollments) },
  { id: 'completion', header: 'Completion Rate', cell: (row) => formatPercent(row.completionRate) },
  {
    id: 'view',
    header: <span className="sr-only">View</span>,
    cell: (row) => (
      <Link href={`/learning-hub/courses/${row.courseId}`} aria-label={`View ${row.title}`} className="text-ink-subtle hover:text-ink">
        <Eye className="size-5" />
      </Link>
    ),
  },
];

interface TopCoursesCardProps {
  courses: readonly CoursePerformance[];
  title?: string;
}

export function TopCoursesCard({ courses, title = 'Recent Space Activities' }: TopCoursesCardProps) {
  return (
    <Card className="min-w-0 xl:col-span-3">
      <CardHeader
        title={title}
        action={
          <Link href="/learning-hub/courses" className="text-[13px] font-medium text-brand-500 hover:underline">
            View all →
          </Link>
        }
      />
      <DataTable columns={columns} rows={courses} getRowId={(r) => `${r.courseId}-${r.title}`} className="px-3 pb-2" />
    </Card>
  );
}
