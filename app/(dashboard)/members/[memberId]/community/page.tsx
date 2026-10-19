import type { Metadata } from 'next';
import { MemberTab } from '@/features/members/components/member-tab';

export const metadata: Metadata = { title: 'Member community' };

export default async function MemberCommunityPage({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <MemberTab id={memberId} tab="community" />;
}
