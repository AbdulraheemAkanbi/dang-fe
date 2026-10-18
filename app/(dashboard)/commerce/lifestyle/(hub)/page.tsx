import type { Metadata } from 'next';
import { DropsScreen } from '@/features/lifestyle/components/drops-screen';

export const metadata: Metadata = { title: 'DANG Lifestyle' };

export default function LifestyleDropsPage() {
  return <DropsScreen />;
}
