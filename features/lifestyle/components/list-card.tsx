"use client";

import { useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { Paginated } from "@/types/common";
import type { ListFilters } from "../types";

/** Filter state shared by the three Lifestyle tables; any filter change resets to page 1. */
export function useListFilters<T extends ListFilters>(initial: Omit<T, "search" | "page" | "pageSize">) {
  const [search, setSearch] = useState("");
  const [rest, setRest] = useState({ ...initial, page: 1, pageSize: 10 as ListFilters["pageSize"] });
  const debounced = useDebouncedValue(search);
  const filters = { ...rest, search: debounced } as unknown as T;
  return {
    filters,
    search,
    setSearch: (value: string) => {
      setSearch(value);
      setRest((r) => ({ ...r, page: 1 }));
    },
    patch: (p: Partial<T>) => setRest((r) => ({ ...r, page: 1, ...p })),
    setPage: (page: number) => setRest((r) => ({ ...r, page })),
    setPageSize: (pageSize: ListFilters["pageSize"]) => setRest((r) => ({ ...r, pageSize, page: 1 })),
  };
}

interface ListCardProps<TRow> {
  searchLabel: string;
  search: string;
  onSearch: (value: string) => void;
  filters: ReactNode;
  columns: readonly DataTableColumn<TRow>[];
  data: Paginated<TRow> | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  emptyState: string;
  getRowId: (row: TRow) => string;
  pageSize: ListFilters["pageSize"];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: ListFilters["pageSize"]) => void;
}

export function ListCard<TRow>(p: ListCardProps<TRow>) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3 lg:gap-6">
        <SearchInput
          aria-label={p.searchLabel}
          placeholder={p.searchLabel}
          value={p.search}
          onChange={(e) => p.onSearch(e.target.value)}
          wrapperClassName="w-full sm:max-w-[606px] sm:flex-1"
          className="h-12"
        />
        <div className="flex flex-wrap items-center gap-3 sm:ml-auto lg:gap-6">{p.filters}</div>
      </div>

      {p.isError ? (
        <div role="alert" className="py-12 text-center text-sm text-danger">
          Couldn&apos;t load this list.{" "}
          <button type="button" onClick={p.onRetry} className="font-medium underline">
            Retry
          </button>
        </div>
      ) : (
        <DataTable
          className="mt-4"
          columns={p.columns}
          rows={p.data?.items ?? []}
          getRowId={p.getRowId}
          isLoading={p.isLoading}
          skeletonRows={p.pageSize > 10 ? 10 : p.pageSize}
          emptyState={p.emptyState}
        />
      )}

      {p.data && p.data.totalItems > 0 && (
        <div className="mt-4">
          <TableFooter
            page={p.data.page}
            totalPages={p.data.totalPages}
            pageSize={p.pageSize}
            onPageChange={p.onPageChange}
            onPageSizeChange={p.onPageSizeChange}
          />
        </div>
      )}
    </Card>
  );
}
