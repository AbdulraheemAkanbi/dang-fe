'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import {
  parseCourseFilters,
  serializeCourseFilters,
  type CourseFilters,
} from '../schemas/course-filters.schema';

/** Courses-table filter state, persisted in the URL so views are shareable and survive refresh. */
export function useCourseFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filters = useMemo(() => parseCourseFilters(new URLSearchParams(searchParams)), [searchParams]);

  const update = useCallback(
    (patch: Partial<CourseFilters>) => {
      // Any change other than paging itself sends the user back to page 1.
      const resetPage = 'page' in patch ? {} : { page: 1 };
      const query = serializeCourseFilters({ ...filters, ...resetPage, ...patch });
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [filters, pathname, router],
  );

  return { filters, update };
}
