import type { Metadata } from 'next';
import { EventStudio } from '@/features/events/studio/event-studio';

export const metadata: Metadata = { title: 'Event studio' };

export default async function EventStudioPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventStudio eventId={eventId} />;
}
