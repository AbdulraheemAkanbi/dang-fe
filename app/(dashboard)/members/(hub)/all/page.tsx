import type { Metadata } from 'next';
import { AllMembersScreen } from '@/features/members/components/all-members';
import type { AttentionFilter } from '@/features/members/types';

export const metadata: Metadata = { title: 'All Members' };

const ATTENTION: readonly AttentionFilter[] = ['failed-payments', 'incomplete-profiles', 'flagged', 'cancelled'];

export default async function AllMembersPage({ searchParams }: { searchParams: Promise<{ attention?: string }> }) {
  const { attention } = await searchParams;
  const initial = ATTENTION.find((a) => a === attention);
  // Keyed so following a different "Needs attention" link resets the filters.
  return <AllMembersScreen key={initial ?? 'all'} initialAttention={initial} />;
}
