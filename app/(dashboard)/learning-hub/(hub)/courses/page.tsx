import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CoursesScreen } from '@/features/learning-hub/components/courses/courses-screen';

export const metadata: Metadata = { title: 'Courses · Learning Hub' };

export default function CoursesPage() {
  // useSearchParams (filters live in the URL) requires a Suspense boundary.
  return (
    <Suspense>
      <CoursesScreen />
    </Suspense>
  );
}
