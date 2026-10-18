import type { Metadata } from 'next';
import { TestersScreen } from '@/features/lifestyle/components/testers-screen';

export const metadata: Metadata = { title: 'Testers · DANG Lifestyle' };

export default function LifestyleTestersPage() {
  return <TestersScreen />;
}
