import type { ReactNode } from 'react';
import { CourseWizardShell } from '@/features/learning-hub/components/create/course-wizard-shell';

export default function NewCourseLayout({ children }: { children: ReactNode }) {
  return <CourseWizardShell>{children}</CourseWizardShell>;
}
