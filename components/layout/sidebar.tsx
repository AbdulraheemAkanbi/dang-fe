'use client';

import { ChevronUp, LogOut, PanelLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { NAV_SECTIONS, type NavItem } from '@/config/navigation';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/ui-store';
import { Logo } from './logo';

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  const [open, setOpen] = useState(active);
  const Icon = item.icon;
  const rowClass = cn(
    'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-white/95 transition-colors hover:bg-white/10',
    active && 'bg-white/15 font-medium',
    collapsed && 'justify-center px-0',
  );

  if (item.children && !collapsed) {
    return (
      <div>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={rowClass}>
          <Icon className="size-[18px] shrink-0" aria-hidden />
          <span className="flex-1 text-left">{item.label}</span>
          <ChevronUp className={cn('size-4 transition-transform', !open && 'rotate-180')} aria-hidden />
        </button>
        {open && (
          <ul className="ml-[22px] mt-1 space-y-0.5 border-l border-white/20 pl-3">
            {item.children.map((child) => (
              <li key={child.href}>
                <Link
                  href={child.href}
                  className={cn(
                    'flex h-9 items-center rounded-md px-3 text-sm text-white/80 hover:bg-white/10 hover:text-white',
                    isActive(pathname, child.href) && 'bg-white/15 text-white',
                  )}
                >
                  {child.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.children?.[0]?.href ?? item.href}
      className={rowClass}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? item.label : undefined}
    >
      <Icon className="size-[18px] shrink-0" aria-hidden />
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );
}

export function SidebarContent({ collapsed }: { collapsed: boolean }) {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const openProfile = useUiStore((s) => s.openProfile);

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center border-b border-line bg-white px-6', collapsed ? 'justify-center px-0' : 'justify-between')}>
        {!collapsed && (
          <Link href="/dashboard" aria-label="Dang! dashboard" className="flex items-center">
            <Logo size="md" />
          </Link>
        )}
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={toggleSidebar}
          className="hidden text-brand-500 lg:block"
        >
          <PanelLeft className="size-5" />
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 pt-6">
        {NAV_SECTIONS.map((section, index) => (
          <div key={section.id} className={cn(index > 0 && 'mt-3 border-t border-white/15 pt-4')}>
            {section.title && !collapsed && (
              <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-wider text-white/70">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-3 pb-6">
        <button
          type="button"
          onClick={() => openProfile('logout')}
          title={collapsed ? 'Logout' : undefined}
          className={cn(
            'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-white/95 hover:bg-white/10',
            collapsed && 'justify-center px-0',
          )}
        >
          <LogOut className="size-[18px]" aria-hidden />
          {!collapsed && 'Logout'}
        </button>
      </div>
    </div>
  );
}
