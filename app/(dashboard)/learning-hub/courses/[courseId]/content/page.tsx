import type { Metadata } from "next";
import { ContentTab } from "../../../../../../components/detail/content-tab";

export const metadata: Metadata = { title: "Course Content · Learning Hub" };

export default function CourseContentPage() {
  return <ContentTab />;
}
