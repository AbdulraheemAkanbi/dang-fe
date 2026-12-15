import { SearchInput } from '@/components/ui/search-input';
import { Select } from '@/components/ui/select';
import type { CourseFilters } from '../../schemas/course-filters.schema';
import { STATUS_OPTIONS, TIER_OPTIONS } from '../../data/options';
import { useCategoryOptions } from '../../hooks/use-learning-hub';

interface CoursesToolbarProps {
  filters: CourseFilters;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onFilterChange: (patch: Partial<CourseFilters>) => void;
}

export function CoursesToolbar({ filters, searchValue, onSearchChange, onFilterChange }: CoursesToolbarProps) {
  const categories = useCategoryOptions();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchInput
        aria-label="Search courses"
        placeholder="Search Courses"
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        wrapperClassName="min-w-[220px] flex-1"
      />
      <Select
        variant="filter"
        aria-label="Filter by category"
        placeholder="Category"
        options={categories}
        value={filters.category}
        onChange={(e) => onFilterChange({ category: e.target.value })}
      />
      <Select
        variant="filter"
        aria-label="Filter by access tier"
        placeholder="Access tier"
        options={TIER_OPTIONS}
        value={filters.accessTier}
        onChange={(e) => onFilterChange({ accessTier: e.target.value as CourseFilters['accessTier'] })}
      />
      <Select
        variant="filter"
        aria-label="Filter by status"
        placeholder="Status"
        options={STATUS_OPTIONS}
        value={filters.status}
        onChange={(e) => onFilterChange({ status: e.target.value as CourseFilters['status'] })}
      />
    </div>
  );
}
