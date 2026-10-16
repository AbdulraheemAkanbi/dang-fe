"use client";

import { Plus } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { useCourseDraftStore } from "../../features/learning-hub/hooks/use-course-draft-store";

export function CreateCourseButton() {
  const reset = useCourseDraftStore((s) => s.reset);
  return (
    <LinkButton
      href="/learning-hub/courses/new"
      variant="dark"
      size="lg"
      leftIcon={<Plus className="size-4" aria-hidden />}
      onClick={reset}
    >
      Create Courses
    </LinkButton>
  );
}
