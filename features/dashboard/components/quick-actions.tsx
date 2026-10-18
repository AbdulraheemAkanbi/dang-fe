import { CalendarPlus, Megaphone, Presentation, UserRoundPlus, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

const ACTIONS: { label: string; href: string; icon: LucideIcon; tint: string }[] = [
  { label: "Create Post", href: "/community/posts", icon: CalendarPlus, tint: "bg-blue-50 text-blue-600" },
  { label: "Create Events", href: "/events", icon: Megaphone, tint: "bg-emerald-50 text-emerald-600" },
  { label: "Membership", href: "/members", icon: UsersRound, tint: "bg-orange-50 text-orange-500" },
  { label: "Create Community", href: "/community/spaces", icon: UserRoundPlus, tint: "bg-red-50 text-red-500" },
  { label: "Reports", href: "/dashboard", icon: Presentation, tint: "bg-violet-50 text-violet-600" },
];

export function QuickActions() {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
      {ACTIONS.map(({ label, href, icon: Icon, tint }) => (
        <Link
          key={label}
          href={href}
          className="group rounded-card border border-line bg-white p-4 text-center shadow-card transition-colors hover:border-brand-200"
        >
          <span className={cn("flex h-14 items-center justify-center rounded-lg transition-transform group-hover:scale-[1.02]", tint)}>
            <Icon className="size-6" aria-hidden />
          </span>
          <span className="mt-4 block text-[13px] font-medium text-ink">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
