'use client';

import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { ReminderStack } from '@/features/reminders/components/reminder-stack';
import { useUiStore } from '@/stores/ui-store';
import { SidebarContent } from './sidebar';
import { Topbar } from './topbar';

export function AppShell({ children }: { children: ReactNode }) {
  const { sidebarCollapsed, mobileNavOpen, setMobileNavOpen } = useUiStore();
  const pathname = usePathname();

  // Close the mobile drawer after navigating.
  useEffect(() => setMobileNavOpen(false), [pathname, setMobileNavOpen]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden bg-brand-600 transition-[width] duration-200 lg:block',
          sidebarCollapsed ? 'w-[72px]' : 'w-[240px]',
        )}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 bg-brand-600">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-4 z-10 text-ink-muted"
            >
              <X className="size-5" />
            </button>
            <SidebarContent collapsed={false} />
          </aside>
        </div>
      )}

      <div className={cn('flex min-h-screen flex-col transition-[padding] duration-200', sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[240px]')}>
        <Topbar />
        <main className="flex-1 px-4 py-6 lg:px-[24px]">{children}</main>
        <ReminderStack />
        <footer className="border-t border-line bg-white py-4 text-center text-sm text-ink">
          Copyright © {new Date().getFullYear()} - DANG
        </footer>
      </div>
    </div>
  );
}
