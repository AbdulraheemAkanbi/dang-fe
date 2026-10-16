import type { Metadata } from "next";
import { Suspense } from "react";
import { LearnersTab } from "../../../../../../components/detail/learners-tab";

export const metadata: Metadata = { title: "Course Learners · Learning Hub" };

export default function CourseLearnersPage() {
  return (
    <Suspense>
      <LearnersTab />
    </Suspense>
  );
}
