import { PAGE_SIZES } from "@/features/learning-hub/schemas/course-filters.schema";
import { Pagination } from "./pagination";
import { Select } from "./select";

const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({
  value: String(n),
  label: String(n),
}));

interface TableFooterProps {
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: (typeof PAGE_SIZES)[number]) => void;
}

export function TableFooter({
  page,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: TableFooterProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3 text-sm text-ink-muted">
        <label htmlFor="page-size">Show Per Page</label>
        <Select
          id="page-size"
          variant="filter"
          className="min-w-[80px] pl-4 text-ink"
          options={PAGE_SIZE_OPTIONS}
          value={String(pageSize)}
          onChange={(e) =>
            onPageSizeChange(
              Number(e.target.value) as (typeof PAGE_SIZES)[number]
            )
          }
        />
      </div>
      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
}
