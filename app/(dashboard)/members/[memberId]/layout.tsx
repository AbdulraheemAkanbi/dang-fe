import type { ReactNode } from 'react';
import { MemberShell } from '@/features/members/components/member-header';

export default async function MemberLayout({ children, params }: { children: ReactNode; params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <MemberShell memberId={memberId}>{children}</MemberShell>;
}
