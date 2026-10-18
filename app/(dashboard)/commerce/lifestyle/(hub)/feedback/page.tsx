import type { Metadata } from 'next';
import { FeedbackScreen } from '@/features/lifestyle/components/feedback-screen';

export const metadata: Metadata = { title: 'Feedback · DANG Lifestyle' };

export default function LifestyleFeedbackPage() {
  return <FeedbackScreen />;
}
