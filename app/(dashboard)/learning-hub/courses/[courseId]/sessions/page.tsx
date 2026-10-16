import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionsTab } from "../../../../../../components/detail/sessions-tab";

export const metadata: Metadata = { title: "Live Sessions · Learning Hub" };

export default function CourseSessionsPage() {
  return (
    <Suspense>
      <SessionsTab />
    </Suspense>
  );
}
