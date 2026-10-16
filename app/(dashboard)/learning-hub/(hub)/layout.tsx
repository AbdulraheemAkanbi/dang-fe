import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { CreateCourseButton } from "@/components/detail/create-course-button";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/learning-hub", exact: true },
  { label: "Courses", href: "/learning-hub/courses" },
];

export default function LearningHubLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Hub"
        description="Monitor course performance and learner progress."
        actions={<CreateCourseButton />}
      />
      <TabNav items={TABS} ariaLabel="Learning Hub sections" />
      {children}
    </div>
  );
}
