import type { Metadata } from 'next';
import { PointsScreen } from '@/features/rewards/components/points-screen';

export const metadata: Metadata = { title: 'Points Configuration' };

export default function PointsPage() {
  return <PointsScreen />;
}
