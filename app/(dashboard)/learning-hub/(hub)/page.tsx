import type { Metadata } from 'next';
import { OverviewScreen } from '@/features/learning-hub/components/overview/overview-screen';

export const metadata: Metadata = { title: 'Learning Hub' };

export default function LearningHubOverviewPage() {
  return <OverviewScreen />;
}
