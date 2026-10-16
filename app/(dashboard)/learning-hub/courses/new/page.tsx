import type { Metadata } from 'next';
import { CourseDetailsForm } from '@/features/learning-hub/components/create/course-details-form';

export const metadata: Metadata = { title: 'Create Course' };

export default function NewCourseDetailsPage() {
  return <CourseDetailsForm />;
}
