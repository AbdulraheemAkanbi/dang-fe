import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export type PageItem = number | 'ellipsis';

/** e.g. [1, 2, 3, "ellipsis", 10] — always keeps first/last plus a window around the current page. */
export function getPageItems(current: number, total: number, siblings = 1): PageItem[] {
  const maxVisible = siblings * 2 + 5;
  if (total <= maxVisible) return Array.from({ length: total }, (_, i) => i + 1);

  const range = (from: number, to: number): number[] =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const edgeSize = siblings * 2 + 1;

  if (current <= siblings + 2) return [...range(1, edgeSize), 'ellipsis', total];
  if (current >= total - siblings - 1) return [1, 'ellipsis', ...range(total - edgeSize + 1, total)];
  return [1, 'ellipsis', ...range(current - siblings, current + siblings), 'ellipsis', total];
}

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const pageButton =
  'inline-flex size-10 items-center justify-center rounded-lg border text-sm transition-colors disabled:opacity-40';

export function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className={cn('flex items-center gap-2', className)}>
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={cn(pageButton, 'border-line bg-white text-ink-muted hover:bg-surface-page')}
      >
        <ChevronLeft className="size-4" />
      </button>
      {getPageItems(page, totalPages).map((item, i) =>
        item === 'ellipsis' ? (
          <span key={`e${i}`} aria-hidden className="px-1 text-ink-subtle">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? 'page' : undefined}
            aria-label={`Page ${item}`}
            onClick={() => onPageChange(item)}
            className={cn(
              pageButton,
              item === page
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-line bg-white text-ink hover:bg-surface-page',
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className={cn(pageButton, 'border-line bg-white text-ink-muted hover:bg-surface-page')}
      >
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
