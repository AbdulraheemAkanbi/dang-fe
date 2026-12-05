import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { SessionGate } from '@/features/auth/components/session-gate';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <SessionGate>
      <AppShell>{children}</AppShell>
    </SessionGate>
  );
}
