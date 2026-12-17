import {
  BellRing,
  BookOpen,
  Building2,
  CalendarDays,
  FileText,
  House,
  LayoutGrid,
  Megaphone,
  Medal,
  Settings,
  ShieldUser,
  ShoppingBag,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavChild {
  label: string;
  href: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Expandable group (e.g. Community). */
  children?: readonly NavChild[];
}

export interface NavSection {
  id: string;
  title?: string;
  items: readonly NavItem[];
}

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'main',
    items: [
      { label: 'Home', href: '/home', icon: House },
      { label: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
    ],
  },
  {
    id: 'community',
    title: 'Community & Content',
    items: [
      { label: 'Members', href: '/members', icon: Users },
      { label: 'Content', href: '/content', icon: FileText },
      {
        label: 'Community',
        href: '/community',
        icon: UsersRound,
        children: [
          { label: 'Spaces', href: '/community/spaces' },
          { label: 'Moderation & Safety', href: '/community/moderation' },
          { label: 'Inner Circle', href: '/community/inner-circle' },
        ],
      },
    ],
  },
  {
    id: 'experience',
    title: 'Experience',
    items: [
      { label: 'Learning Hub', href: '/learning-hub', icon: BookOpen },
      { label: 'Events', href: '/events', icon: CalendarDays },
    ],
  },
  {
    id: 'business',
    title: 'Business',
    items: [
      { label: 'Commerce', href: '/commerce', icon: ShoppingBag },
      { label: 'Directory', href: '/directory', icon: Building2 },
      { label: 'Payments', href: '/payments', icon: Wallet },
    ],
  },
  {
    id: 'engagement',
    title: 'Engagement',
    items: [
      { label: 'Communications', href: '/communications', icon: Megaphone },
      { label: 'Notifications', href: '/notifications', icon: BellRing },
      { label: 'Leaderboard', href: '/leaderboard', icon: Medal },
    ],
  },
  {
    id: 'admin',
    title: 'Administration',
    items: [
      { label: 'Admin Users', href: '/admin-users', icon: ShieldUser },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];
