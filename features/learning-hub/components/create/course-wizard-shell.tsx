'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Stepper, type StepperStep } from '@/components/ui/stepper';

const STEPS: readonly (StepperStep & { href: string })[] = [
  { id: 'details', label: 'Course Details', href: '/learning-hub/courses/new' },
  { id: 'builder', label: 'Course Builder', href: '/learning-hub/courses/new/builder' },
  { id: 'review', label: 'Review & Publish', href: '/learning-hub/courses/new/review' },
];

export function CourseWizardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const found = STEPS.findIndex((s) => s.href === pathname);
  const currentIndex = found === -1 ? 0 : found;

  return (
    <div>
      <Link href="/learning-hub/courses" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink">
        <ChevronLeft className="size-3.5" aria-hidden /> Back to Courses
      </Link>
      <Stepper steps={STEPS} currentIndex={currentIndex} className="mx-auto mt-4 max-w-5xl border-b border-line pb-4" />
      <div className="mt-6">{children}</div>
    </div>
  );
}
