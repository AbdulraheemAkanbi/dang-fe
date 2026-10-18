import type { Metadata } from 'next';
import { EventsOverviewScreen } from '@/features/events/components/events-overview';

export const metadata: Metadata = { title: 'Events' };

export default function EventsOverviewPage() {
  return <EventsOverviewScreen />;
}
