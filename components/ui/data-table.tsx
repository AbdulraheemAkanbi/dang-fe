import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Skeleton } from './skeleton';

export interface DataTableColumn<TRow> {
  id: string;
  header: ReactNode;
  cell: (row: TRow, index: number) => ReactNode;
  className?: string;
  headerClassName?: string;
}

interface DataTableProps<TRow> {
  columns: readonly DataTableColumn<TRow>[];
  rows: readonly TRow[];
  getRowId: (row: TRow) => string;
  isLoading?: boolean;
  skeletonRows?: number;
  emptyState?: ReactNode;
  className?: string;
  /** Minimum table width before it scrolls horizontally (px). */
  minWidth?: number;
}

/** Generic, strictly-typed table. Columns are declared once per screen as `DataTableColumn<Row>[]`. */
export function DataTable<TRow>({
  columns,
  rows,
  getRowId,
  isLoading = false,
  skeletonRows = 5,
  emptyState,
  className,
  minWidth = 720,
}: DataTableProps<TRow>) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="bg-surface-page">
            {columns.map((col) => (
              <th
                key={col.id}
                scope="col"
                className={cn(
                  'px-4 py-3 text-[13px] font-semibold text-ink-muted first:rounded-l-lg last:rounded-r-lg',
                  col.headerClassName,
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: skeletonRows }, (_, i) => (
              <tr key={i} className="border-b border-line last:border-0">
                {columns.map((col) => (
                  <td key={col.id} className="px-4 py-4">
                    <Skeleton className="h-4 w-3/4" />
                  </td>
                ))}
              </tr>
            ))}
          {!isLoading &&
            rows.map((row, index) => (
              <tr
                key={getRowId(row)}
                className="border-b border-line transition-colors last:border-0 hover:bg-surface-page/60"
              >
                {columns.map((col) => (
                  <td key={col.id} className={cn('px-4 py-3 text-ink-muted', col.className)}>
                    {col.cell(row, index)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {!isLoading && rows.length === 0 && (
        <div className="px-4 py-12 text-center text-sm text-ink-subtle">
          {emptyState ?? 'Nothing to show yet.'}
        </div>
      )}
    </div>
  );
}
