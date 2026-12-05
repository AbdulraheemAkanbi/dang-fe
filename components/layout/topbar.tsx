'use client';

import { Bell, ChevronDown, Menu, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ProfileDialog } from '@/features/account/components/profile-dialog';
import { useAccountSummary } from '@/features/account/hooks/use-account';
import { useCurrentAdmin } from '@/features/auth/hooks/use-auth';
import { ROLE_LABEL } from '@/services';
import { useUnreadMessages } from '@/features/messages/hooks/use-messages';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/ui-store';
import { Avatar } from '@/components/ui/avatar';
import { SearchInput } from '@/components/ui/search-input';

export function Topbar() {
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const openProfile = useUiStore((s) => s.openProfile);
  const summary = useAccountSummary().data;
  const urgent = summary?.urgent ?? 0;
  const inbox = summary?.unread ?? 0;
  // The signed-in admin from the API.
  const admin = useCurrentAdmin().data;
  const name = admin?.name ?? '';
  const unread = useUnreadMessages().data ?? 0;
  const pathname = usePathname();
  const onMessages = pathname.startsWith('/messages');
  // Settings lives under /notifications too, so the bell stays highlighted there.
  const onNotifications = pathname.startsWith('/notifications');
  // Same query the Notifications screen opens with, so the dot clears when items are marked read.
  const unreadNotifications = useNotifications({ category: 'all', search: '', sort: 'newest' }).data?.unread.all ?? 0;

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
        <Link
          href="/messages"
          aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}
          aria-current={onMessages ? 'page' : undefined}
          className={cn(
            'relative flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-black/5',
            onMessages && 'bg-brand-50 text-brand-500',
          )}
        >
          <MessageCircle className="size-5" />
          {unread > 0 && (
            <span className="absolute right-0 top-0 flex min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-semibold leading-4 text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>
        <Link
          href="/notifications"
          aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : 'Notifications'}
          aria-current={onNotifications ? 'page' : undefined}
          className={cn(
            'relative flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-black/5',
            onNotifications && 'bg-brand-50 text-brand-500',
          )}
        >
          <Bell className="size-5" />
          {unreadNotifications > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-danger" aria-hidden />}
        </Link>
        <button
          type="button"
          onClick={() => openProfile('account')}
          aria-haspopup="dialog"
          aria-label={`Your profile${urgent ? `, ${urgent} urgent` : ''}${inbox ? `, ${inbox} unread in your inbox` : ''}`}
          className="flex items-center gap-3 rounded-lg py-1 pl-1 pr-2 hover:bg-black/5"
        >
          <span className="relative">
            <Avatar name={name || 'Admin'} src={admin?.avatarUrl} online />
            {urgent > 0 && (
              <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-danger text-[9px] font-semibold text-white ring-2 ring-white" aria-hidden>
                {urgent}
              </span>
            )}
          </span>
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-[13px] font-medium">{name}</span>
            <span className="block text-[11px] text-ink-subtle">{admin ? ROLE_LABEL[admin.role] : ''}</span>
          </span>
          <ChevronDown className="hidden size-4 text-ink-muted sm:block" aria-hidden />
        </button>
      </div>
      <ProfileDialog />
    </header>
  );
}
