import type { Metadata } from 'next';
import { MembersOverviewScreen } from '@/features/members/components/members-overview';

export const metadata: Metadata = { title: 'Members' };

export default function MembersOverviewPage() {
  return <MembersOverviewScreen />;
}
