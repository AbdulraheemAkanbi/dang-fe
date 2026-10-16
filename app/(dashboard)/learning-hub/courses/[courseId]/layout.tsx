import type { ReactNode } from "react";
import { CourseDetailShell } from "../../../../../components/detail/course-detail-shell";

export default function CourseDetailLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <CourseDetailShell>{children}</CourseDetailShell>;
}
