import { Card } from "@/components/ui/card";
import { formatNumber, formatPercent } from "@/lib/format";
import type { CourseDetail } from "@/features/learning-hub/types";

export function CourseStats({ course }: { course: CourseDetail }) {
  const stats = [
    { label: "Learners Enrolled", value: formatNumber(course.enrolled) },
    { label: "Completion rate", value: formatPercent(course.completionRate) },
    {
      label: "Certificates Issued",
      value: formatNumber(course.certificatesIssued),
    },
  ];
  return (
    <Card className="grid gap-4 rounded-2xl p-4 sm:grid-cols-3">
      {stats.map((s) => (
        <div
          key={s.label}
          className="rounded-xl bg-surface-page py-5 text-center"
        >
          <p className="font-heading text-[32px] font-medium leading-10 text-ink-muted">
            {s.value}
          </p>
          <p className="mt-1 text-sm text-ink-muted">{s.label}</p>
        </div>
      ))}
    </Card>
  );
}
