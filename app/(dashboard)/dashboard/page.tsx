import type { Metadata } from 'next';
import { ComingSoon } from '@/components/ui/coming-soon';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return <ComingSoon title="Dashboard" description="The main dashboard screen hasn’t been designed yet. Learning Hub is the first module built." />;
}
