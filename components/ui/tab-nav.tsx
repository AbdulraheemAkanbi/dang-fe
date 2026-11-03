'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

export interface TabNavItem {
  label: string;
  href: string;
  /** Match the pathname exactly (use for index tabs such as "Overview"). */
  exact?: boolean;
  /** Small count pill after the label, e.g. open reports. */
  count?: number;
}

interface TabNavProps {
  items: readonly TabNavItem[];
  ariaLabel: string;
  className?: string;
}

/** Route-driven tabs: each tab is a real URL so it is linkable and back-button friendly. */
export function TabNav({ items, ariaLabel, className }: TabNavProps) {
  const pathname = usePathname();
  return (
    <nav aria-label={ariaLabel} className={cn('flex gap-1 border-b border-line', className)}>
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 px-3 pb-3 pt-2 text-sm transition-colors',
              active
                ? 'border-brand-500 font-medium text-ink'
                : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'ml-2 rounded-md px-1.5 py-0.5 text-xs font-medium',
                  active ? 'bg-brand-50 text-brand-500' : 'bg-surface-page text-ink-muted',
                )}
              >
                {item.count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
