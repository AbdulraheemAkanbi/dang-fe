"use client";

import { Check } from "lucide-react";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ExpandableText } from "@/components/ui/expandable-text";
import { Skeleton } from "@/components/ui/skeleton";
import { useCourse } from "../../features/learning-hub/hooks/use-learning-hub";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4">
      <h2 className="font-heading text-lg font-medium">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function OverviewTab() {
  const { courseId } = useParams<{ courseId: string }>();
  const { data: course } = useCourse(courseId);
  if (!course) return <Skeleton className="h-64 w-full rounded-2xl" />;
  return (
    <div className="space-y-4">
      <Section title="About the course">
        {course.description ? (
          <ExpandableText text={course.description} />
        ) : (
          <p className="text-sm text-ink-subtle">No description added yet.</p>
        )}
      </Section>
      {course.learningObjectives.length > 0 && (
        <Section title="What you’ll learn">
          <ul className="space-y-3.5">
            {course.learningObjectives.map((item) => (
              <li
                key={item}
                className="flex items-center gap-3 text-[15px] text-ink-muted"
              >
                <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-500">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {course.requirements.length > 0 && (
        <Section title="Requirements">
          <ol className="space-y-3.5">
            {course.requirements.map((item, i) => (
              <li
                key={item}
                className="flex items-center gap-3 text-[15px] text-ink-muted"
              >
                <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] font-medium text-brand-500">
                  {i + 1}
                </span>
                {item}
              </li>
            ))}
          </ol>
        </Section>
      )}
      <Section title="Instructor">
        <div className="flex items-center gap-3">
          <Avatar name={course.instructor.name} className="size-11" />
          <span className="text-[15px] text-ink">{course.instructor.name}</span>
        </div>
      </Section>
    </div>
  );
}
