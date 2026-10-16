import { SearchInput } from '@/components/ui/search-input';
import { Select } from '@/components/ui/select';
import type { CourseFilters } from '../../schemas/course-filters.schema';
import {
  CATEGORY_OPTIONS,
  INSTRUCTOR_OPTIONS,
  PRICE_OPTIONS,
  STATUS_OPTIONS,
  TIER_OPTIONS,
} from '../../data/options';

interface CoursesToolbarProps {
  filters: CourseFilters;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onFilterChange: (patch: Partial<CourseFilters>) => void;
}

export function CoursesToolbar({ filters, searchValue, onSearchChange, onFilterChange }: CoursesToolbarProps) {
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
        options={CATEGORY_OPTIONS}
        value={filters.category}
        onChange={(e) => onFilterChange({ category: e.target.value })}
      />
      <Select
        variant="filter"
        aria-label="Filter by instructor"
        placeholder="Instructor"
        options={INSTRUCTOR_OPTIONS}
        value={filters.instructor}
        onChange={(e) => onFilterChange({ instructor: e.target.value })}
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
        aria-label="Filter by price"
        placeholder="Price"
        options={PRICE_OPTIONS}
        value={filters.price}
        onChange={(e) => onFilterChange({ price: e.target.value as CourseFilters['price'] })}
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
