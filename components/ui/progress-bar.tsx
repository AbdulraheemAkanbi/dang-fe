import { cn } from "@/lib/cn";

function fillClass(value: number): string {
  if (value >= 100) return "bg-success-accent";
  if (value < 10) return "bg-danger";
  return "bg-brand-500";
}

export function ProgressBar({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className?: string;
}) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      className={cn("h-1 w-20 overflow-hidden rounded-full bg-line", className)}
    >
      <div
        className={cn("h-full rounded-full", fillClass(v))}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}
