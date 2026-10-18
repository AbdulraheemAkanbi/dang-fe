"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/filter-chips";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlFilters } from "../../../learning-hub/hooks/use-url-filters";
import { SPACE_CATEGORY_OPTIONS } from "../../data/options";
import { useSpaces } from "../../hooks/use-community";
import { SpaceFilters, spaceFiltersSchema } from "../../schemas/space-filters.schema";
import { SpaceCard } from "./space-card";
import { SpacesTable } from "./spaces-table";

export function SpacesScreen() {
  const { filters, update } = useUrlFilters<SpaceFilters>(spaceFiltersSchema) as { filters: SpaceFilters; update: (newFilters: Partial<SpaceFilters>) => void };
  const { data, isLoading, isError, refetch } = useSpaces(filters as SpaceFilters);

  const [search, setSearch] = useState(filters.search);
  const debounced = useDebouncedValue(search);
  useEffect(() => {
    if (debounced !== filters.search) update({ search: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const counts = data?.counts;

  return (
    <Card className="space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          aria-label="Search spaces"
          placeholder="Search"
          wrapperClassName="w-full max-w-sm flex-1"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          variant="filter"
          aria-label="Filter by category"
          placeholder="Category"
          options={SPACE_CATEGORY_OPTIONS}
          value={filters.category}
          onChange={(e) => update({ category: e.target.value })}
        />
        <FilterChips
          ariaLabel="Filter by status"
          value={filters.status}
          onChange={(status) => update({ status })}
          options={[
            { value: "all", label: "All", count: counts?.all },
            { value: "active", label: "Active", count: counts?.active },
            { value: "inactive", label: "Inactive", count: counts?.inactive },
          ]}
        />
        <div className="ml-auto">
          <ViewToggle
            value={filters.view}
            onChange={(view) => update({ view })}
          />
        </div>
      </div>

      {isError ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          Couldn’t load spaces.{" "}
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-medium text-brand-500 hover:underline"
          >
            Try again
          </button>
        </p>
      ) : filters.view === "list" ? (
        <SpacesTable
          spaces={data?.items ?? []}
          isLoading={isLoading}
          pageSize={filters.pageSize}
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : data && data.items.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.items.map((space) => (
            <SpaceCard key={space.id} space={space} />
          ))}
        </div>
      ) : (
        <p className="py-12 text-center text-sm text-ink-subtle">
          No spaces match your filters.
        </p>
      )}

      <TableFooter
        page={data?.page ?? filters.page}
        totalPages={data?.totalPages ?? 1}
        pageSize={filters.pageSize}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
    </Card>
  );
}
