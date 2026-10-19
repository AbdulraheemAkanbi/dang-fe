import type { Metadata } from 'next';
import { MemberTab } from '@/features/members/components/member-tab';

export const metadata: Metadata = { title: 'Member payments' };

export default async function MemberPaymentPage({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <MemberTab id={memberId} tab="payment" />;
}
