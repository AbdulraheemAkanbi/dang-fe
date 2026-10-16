import type { Metadata } from "next";
import { OverviewTab } from "../../../../../components/detail/overview-tab";

export const metadata: Metadata = { title: "Course Details · Learning Hub" };

export default function CourseOverviewPage() {
  return <OverviewTab />;
}
