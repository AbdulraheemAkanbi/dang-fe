'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useCourses } from '../../hooks/use-learning-hub';
import { useCourseFilters } from '../../hooks/use-course-filters';
import { PAGE_SIZES } from '../../schemas/course-filters.schema';
import { CoursesTable } from './courses-table';
import { CoursesToolbar } from './courses-toolbar';

const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }));

export function CoursesScreen() {
  const { filters, update } = useCourseFilters();
  const { data, isLoading, isError, refetch } = useCourses(filters);

  // Search is typed locally and pushed to the URL (debounced) to avoid a request per keystroke.
  const [search, setSearch] = useState(filters.search);
  const debouncedSearch = useDebouncedValue(search);
  useEffect(() => {
    if (debouncedSearch !== filters.search) update({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  return (
    <Card className="space-y-5 p-4">
      <CoursesToolbar filters={filters} searchValue={search} onSearchChange={setSearch} onFilterChange={update} />

      {isError ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          Couldn’t load courses.{' '}
          <button type="button" onClick={() => void refetch()} className="font-medium text-brand-500 hover:underline">
            Try again
          </button>
        </p>
      ) : (
        <CoursesTable courses={data?.items ?? []} isLoading={isLoading} pageSize={filters.pageSize} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          <label htmlFor="page-size">Show Per Page</label>
          <Select
            id="page-size"
            variant="filter"
            className="min-w-[80px] pl-4 text-ink"
            options={PAGE_SIZE_OPTIONS}
            value={String(filters.pageSize)}
            onChange={(e) => update({ pageSize: Number(e.target.value) as typeof filters.pageSize })}
          />
        </div>
        <Pagination
          page={data?.page ?? filters.page}
          totalPages={data?.totalPages ?? 1}
          onPageChange={(page) => update({ page })}
        />
      </div>
    </Card>
  );
}
