import { Badge } from "@/components/ui/badge";
import type { MembershipTier } from "@/types/common";
import { TIER_LABELS } from "@/features/learning-hub/data/options";
import type {
  CourseSessionStatus,
  LearnerStatus,
} from "@/features/learning-hub/types";

const LEARNER_STATUS: Record<
  LearnerStatus,
  { label: string; tone: "success" | "info" | "neutral" }
> = {
  completed: { label: "Completed", tone: "success" },
  in_progress: { label: "In Progress", tone: "info" },
  not_started: { label: "Not Started", tone: "neutral" },
};
export function LearnerStatusBadge({ status }: { status: LearnerStatus }) {
  const { label, tone } = LEARNER_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}

const TIER_TONE: Record<MembershipTier, "warning" | "pink" | "violet"> = {
  free: "warning",
  insider: "pink",
  inner_circle: "violet",
};
export function TierBadge({ tier }: { tier: MembershipTier }) {
  return <Badge tone={TIER_TONE[tier]}>{TIER_LABELS[tier]}</Badge>;
}

const SESSION_STATUS: Record<
  CourseSessionStatus,
  { label: string; tone: "danger" | "neutral" | "success" }
> = {
  live: { label: "Live", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
  completed: { label: "Completed", tone: "success" },
};
export function SessionStatusBadge({
  status,
}: {
  status: CourseSessionStatus;
}) {
  const { label, tone } = SESSION_STATUS[status];
  return (
    <Badge tone={tone}>
      {status === "live" && (
        <span aria-hidden className="size-1.5 rounded-full bg-danger" />
      )}
      {label}
    </Badge>
  );
}
