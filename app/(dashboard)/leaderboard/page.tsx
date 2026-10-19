import type { Metadata } from 'next';
import { RewardsOverviewScreen } from '@/features/rewards/components/rewards-overview';

export const metadata: Metadata = { title: 'Rewards & Gamification' };

export default function RewardsOverviewPage() {
  return <RewardsOverviewScreen />;
}
