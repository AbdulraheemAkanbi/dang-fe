import type { Metadata } from 'next';
import { EventsCalendarScreen } from '@/features/events/components/events-calendar';

export const metadata: Metadata = { title: 'Events calendar' };

export default function EventsCalendarPage() {
  return <EventsCalendarScreen />;
}
