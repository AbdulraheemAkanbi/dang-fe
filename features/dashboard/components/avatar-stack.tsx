import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

interface AvatarStackProps {
  people: readonly { name: string; avatarUrl?: string | undefined }[];
  max?: number;
  className?: string;
}

export function AvatarStack({ people, max = 3, className }: AvatarStackProps) {
  const shown = people.slice(0, max);
  return (
    <span className={cn("flex -space-x-2", className)}>
      {shown.map((p, i) => (
        <Avatar key={`${p.name}-${i}`} name={p.name} src={p.avatarUrl} className="size-6 rounded-full ring-2 ring-white" />
      ))}
    </span>
  );
}
