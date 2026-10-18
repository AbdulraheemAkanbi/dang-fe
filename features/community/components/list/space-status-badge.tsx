import { Badge } from "@/components/ui/badge";

export function SpaceStatusBadge({
  isActive,
  className,
}: {
  isActive: boolean;
  className?: string;
}) {
  return (
    <Badge tone={isActive ? "success" : "neutral"} className={className}>
      {isActive ? "Active" : "Inactive"}
    </Badge>
  );
}
