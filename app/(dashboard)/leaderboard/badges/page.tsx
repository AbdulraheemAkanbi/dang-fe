import type { Metadata } from 'next';
import { BadgesScreen } from '@/features/rewards/components/badges-screen';

export const metadata: Metadata = { title: 'Badges & Streaks' };

export default function BadgesPage() {
  return <BadgesScreen />;
}
