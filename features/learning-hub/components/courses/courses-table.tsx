import { Eye } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatNumber, formatPercent, formatPrice, formatShortDate } from '@/lib/format';
import type { Course, CourseStatus } from '../../types';
import { CourseThumbnail } from '../course-thumbnail';

const STATUS_TONE: Record<CourseStatus, 'success' | 'warning'> = {
  published: 'success',
  draft: 'warning',
};

const columns: DataTableColumn<Course>[] = [
  {
    id: 'course',
    header: 'Course',
    cell: (c) => (
      <div className="flex items-center gap-3">
        <CourseThumbnail src={c.thumbnailUrl} className="size-[42px]" />
        <span className="font-medium text-ink">{c.title}</span>
      </div>
    ),
  },
  { id: 'category', header: 'Category', cell: (c) => c.category.name },
  {
    id: 'price',
    header: 'Price',
    cell: (c) => (c.pricing.kind === 'free' ? 'Free' : formatPrice(c.pricing.amount, c.pricing.currency)),
  },
  { id: 'enrolled', header: 'Enrolled', cell: (c) => formatNumber(c.enrolled) },
  { id: 'completion', header: 'Completion Rate', cell: (c) => formatPercent(c.completionRate) },
  { id: 'updated', header: 'Last Updated', cell: (c) => formatShortDate(c.updatedAt) },
  {
    id: 'status',
    header: 'Status',
    cell: (c) => (
      <Badge tone={STATUS_TONE[c.status]} className="capitalize">
        {c.status}
      </Badge>
    ),
  },
  {
    id: 'view',
    header: <span className="sr-only">Actions</span>,
    cell: (c) => (
      <Link href={`/learning-hub/courses/${c.id}`} aria-label={`View ${c.title}`} className="text-ink-subtle hover:text-ink">
        <Eye className="size-5" />
      </Link>
    ),
  },
];

interface CoursesTableProps {
  courses: readonly Course[];
  isLoading: boolean;
  pageSize: number;
}

export function CoursesTable({ courses, isLoading, pageSize }: CoursesTableProps) {
  return (
    <DataTable
      columns={columns}
      rows={courses}
      getRowId={(c) => c.id}
      isLoading={isLoading}
      skeletonRows={pageSize}
      emptyState="No courses match your filters."
    />
  );
}
