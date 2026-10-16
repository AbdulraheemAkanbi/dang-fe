'use client';

import { Bell, ChevronDown, Menu, MessageCircle } from 'lucide-react';
import { CURRENT_ADMIN } from '@/config/current-admin';
import { useUiStore } from '@/stores/ui-store';
import { Avatar } from '@/components/ui/avatar';
import { SearchInput } from '@/components/ui/search-input';

function IconButton({ label, badge, dot, children }: { label: string; badge?: number; dot?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="relative flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-black/5"
    >
      {children}
      {badge !== undefined && (
        <span className="absolute right-0 top-0 flex size-4 items-center justify-center rounded-full bg-brand-500 text-[9px] font-semibold text-white">
          {badge}
        </span>
      )}
      {dot && <span className="absolute right-2 top-2 size-2 rounded-full bg-danger" />}
    </button>
  );
}

export function Topbar() {
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white px-4 lg:px-6">
      <button
        type="button"
        aria-label="Open navigation"
        onClick={() => setMobileNavOpen(true)}
        className="flex size-9 items-center justify-center rounded-lg text-ink-muted hover:bg-black/5 lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      <SearchInput
        aria-label="Search in DANG"
        placeholder="Search in DANG"
        wrapperClassName="w-full max-w-[350px]"
        trailing={
          <kbd className="rounded bg-gray-100 px-2 py-1 font-sans text-[11px] text-ink-muted">CTRL + /</kbd>
        }
      />

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <IconButton label="Messages" badge={5}>
          <MessageCircle className="size-5" />
        </IconButton>
        <IconButton label="Notifications" dot>
          <Bell className="size-5" />
        </IconButton>
        <button type="button" className="flex items-center gap-3 rounded-lg py-1 pl-1 pr-2 hover:bg-black/5">
          <Avatar name={CURRENT_ADMIN.name} src={CURRENT_ADMIN.avatarUrl} online />
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-[13px] font-medium">{CURRENT_ADMIN.name}</span>
            <span className="block text-[11px] text-ink-subtle">{CURRENT_ADMIN.role}</span>
          </span>
          <ChevronDown className="hidden size-4 text-ink-muted sm:block" aria-hidden />
        </button>
      </div>
    </header>
  );
}
