import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LeadersShareScreen } from '@/features/rewards/components/leaders-share-screen';

export const metadata: Metadata = { title: { absolute: 'Top Members of the Month · DANG' } };

export default async function LeadersSharePage({ params }: { params: Promise<{ period: string }> }) {
  const { period } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) notFound();
  return <LeadersShareScreen period={period} />;
}
