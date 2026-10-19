import { Badge, type BadgeProps } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { PLANS } from "../data/mock";
import type { MemberStatus, PlanId } from "../types";

const PLAN_TONE: Record<PlanId, NonNullable<BadgeProps["tone"]>> = {
  leader: "success",
  boss: "pink",
  baby: "violet",
  free: "neutral",
};

export function PlanBadge({ plan, className, upper }: { plan: PlanId; className?: string; upper?: boolean }) {
  return (
    <Badge tone={PLAN_TONE[plan]} className={cn("whitespace-nowrap text-xs", upper && "uppercase tracking-wide", className)}>
      {PLANS[plan].name}
    </Badge>
  );
}

const STATUS: Record<MemberStatus, { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-success" },
  inactive: { label: "Inactive", dot: "bg-ink-subtle" },
  suspended: { label: "Suspended", dot: "bg-danger" },
};

export function StatusPill({ status }: { status: MemberStatus }) {
  const s = STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-white px-2 py-0.5 text-xs text-ink">
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

function tone(value: number): { bar: string; text: string } {
  if (value < 40) return { bar: "bg-danger", text: "text-danger" };
  if (value < 70) return { bar: "bg-warning", text: "text-warning" };
  return { bar: "bg-success", text: "text-success" };
}

export function EngagementBar({ value }: { value: number }) {
  const t = tone(value);
  return (
    <span className="flex items-center gap-2">
      <span role="progressbar" aria-label="Engagement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
        <span className={cn("block h-full rounded-full", t.bar)} style={{ width: `${value}%` }} />
      </span>
      <span className={cn("text-sm", t.text)}>{value}%</span>
    </span>
  );
}

/** ISO -> "Jan 2026" / "August 2026" */
export function monthYear(iso: string, long = false): string {
  return new Date(iso).toLocaleDateString("en-US", { month: long ? "long" : "short", year: "numeric", timeZone: "Africa/Lagos" });
}

/** ISO -> "12th Sept, 2026" style used across tables. */
export function dayMonthYear(iso: string): string {
  const d = new Date(iso);
  const day = Number(d.toLocaleDateString("en-US", { day: "numeric", timeZone: "Africa/Lagos" }));
  const suffix = ["th", "st", "nd", "rd"][((day % 100) - 20) % 10] ?? ["th", "st", "nd", "rd"][day % 100] ?? "th";
  const month = d.toLocaleDateString("en-US", { month: "short", timeZone: "Africa/Lagos" });
  return `${day}${suffix} ${month === "Sep" ? "Sept" : month}, ${d.getFullYear()}`;
}
