import type { ReactNode } from 'react';
import { EventsShell } from '@/features/events/components/events-shell';

export default function EventsLayout({ children }: { children: ReactNode }) {
  return <EventsShell>{children}</EventsShell>;
}
