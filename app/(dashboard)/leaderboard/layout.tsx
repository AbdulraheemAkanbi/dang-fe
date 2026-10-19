import type { ReactNode } from 'react';
import { RewardsShell } from '@/features/rewards/components/rewards-shell';

export default function RewardsLayout({ children }: { children: ReactNode }) {
  return <RewardsShell>{children}</RewardsShell>;
}
