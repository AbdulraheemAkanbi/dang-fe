import type { Metadata } from 'next';
import { LiveSessionsScreen } from '@/features/events/components/live-sessions';

export const metadata: Metadata = { title: 'Live sessions' };

export default function LiveSessionsPage() {
  return <LiveSessionsScreen />;
}
