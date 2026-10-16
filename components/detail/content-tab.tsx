"use client";

import { FileText, PlayCircle, Video } from "lucide-react";
import { useParams } from "next/navigation";
import { Disclosure } from "@/components/ui/disclosure";
import { Skeleton } from "@/components/ui/skeleton";
import { useCourse } from "../../features/learning-hub/hooks/use-learning-hub";
import type { LessonType } from "@/features/learning-hub/types";

const LESSON_ICON: Record<LessonType, typeof Video> = {
  video_text: PlayCircle,
  video: Video,
  text: FileText,
};

export function ContentTab() {
  const { courseId } = useParams<{ courseId: string }>();
  const { data: course } = useCourse(courseId);
  if (!course) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (course.modules.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center text-sm text-ink-subtle">
        This course has no modules yet. Use{" "}
        <span className="font-medium text-ink">Edit Course</span> to add some.
      </div>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl bg-white p-3">
      {course.modules.map((module) => {
        const count = module.lessons.length;
        return (
          <Disclosure
            key={module.id}
            title={module.title || "Untitled module"}
            subtitle={`${count} ${count === 1 ? "Lesson" : "Lessons"}`}
          >
            {count === 0 ? (
              <p className="text-sm text-ink-subtle">
                No lessons in this module.
              </p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {module.lessons.map((lesson) => {
                  const Icon = LESSON_ICON[lesson.type];
                  return (
                    <li
                      key={lesson.id}
                      className="flex items-center gap-3 py-2.5 text-sm"
                    >
                      <Icon
                        className="size-4 shrink-0 text-brand-500"
                        aria-hidden
                      />
                      <span className="flex-1 text-ink">{lesson.title}</span>
                      {lesson.estimatedDuration && (
                        <span className="text-ink-subtle">
                          {lesson.estimatedDuration}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Disclosure>
        );
      })}
    </div>
  );
}
