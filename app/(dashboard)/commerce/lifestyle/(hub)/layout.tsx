import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { LinkButton } from '@/components/ui/button';
import { TabNav, type TabNavItem } from '@/components/ui/tab-nav';
import { LifestyleStats } from '@/features/lifestyle/components/lifestyle-stats';

const TABS: readonly TabNavItem[] = [
  { label: 'Product Drop', href: '/commerce/lifestyle', exact: true },
  { label: 'Testers', href: '/commerce/lifestyle/testers' },
  { label: 'Feedback', href: '/commerce/lifestyle/feedback' },
];

export default function LifestyleLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="DANG Lifestyle"
        description="Monitor product drops and the tester programme"
        actions={
          <LinkButton href="/commerce/lifestyle/drops/new" variant="dark" size="lg" leftIcon={<Plus className="size-4" aria-hidden />}>
            Create Drop
          </LinkButton>
        }
      />
      <LifestyleStats />
      <TabNav items={TABS} ariaLabel="DANG Lifestyle sections" />
      {children}
    </div>
  );
}
