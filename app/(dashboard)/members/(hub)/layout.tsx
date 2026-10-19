import type { ReactNode } from 'react';
import { MembersShell } from '@/features/members/components/members-shell';

export default function MembersHubLayout({ children }: { children: ReactNode }) {
  return <MembersShell>{children}</MembersShell>;
}
