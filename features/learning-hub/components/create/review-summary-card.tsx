import type { LucideIcon } from "lucide-react";

export interface SummaryRow {
  label: string;
  value: string;
}

interface ReviewSummaryCardProps {
  icon: LucideIcon;
  title: string;
  rows: readonly SummaryRow[];
}

export function ReviewSummaryCard({
  icon: Icon,
  title,
  rows,
}: ReviewSummaryCardProps) {
  return (
    <section className="overflow-hidden rounded-card border border-line bg-white shadow-card">
      <h3 className="flex items-center gap-3 bg-brand-50/70 px-5 py-4 text-sm font-medium">
        <Icon className="size-4 text-brand-500" aria-hidden /> {title}
      </h3>
      <dl className="divide-y divide-line">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-6 px-5 py-3.5 text-sm"
          >
            <dt className="text-ink-subtle">{row.label}</dt>
            <dd className="text-right font-medium">{row.value || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
