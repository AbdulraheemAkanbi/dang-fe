import type { Metadata } from "next";
import { CourseBuilderScreen } from "@/features/learning-hub/components/create/course-builder-screen";

export const metadata: Metadata = { title: "Course Builder" };

export default function CourseBuilderPage() {
  return <CourseBuilderScreen />;
}
