import type { Metadata } from 'next';
import { AllEventsScreen } from '@/features/events/components/all-events';

export const metadata: Metadata = { title: 'All Events' };

export default function AllEventsPage() {
  return <AllEventsScreen />;
}
