import type { Metadata } from 'next';
import { ChallengesScreen } from '@/features/rewards/components/challenges-screen';

export const metadata: Metadata = { title: 'Challenges' };

export default function ChallengesPage() {
  return <ChallengesScreen />;
}
