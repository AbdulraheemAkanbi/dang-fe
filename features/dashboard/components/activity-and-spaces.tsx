import { BookOpenText, CalendarCheck, FileText, MessageSquare, UserRoundPlus, UsersRound, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatCount, formatRelativeLong } from "@/lib/format";
import type { ActiveSpace, Activity, ActivityKind } from "../types";
import { AvatarStack } from "./avatar-stack";

const KIND: Record<ActivityKind, { icon: LucideIcon; tint: string }> = {
  course: { icon: BookOpenText, tint: "bg-blue-50 text-blue-600" },
  discussion: { icon: MessageSquare, tint: "bg-emerald-50 text-emerald-600" },
  members: { icon: UserRoundPlus, tint: "bg-red-50 text-red-500" },
  event: { icon: CalendarCheck, tint: "bg-amber-50 text-amber-500" },
  content: { icon: FileText, tint: "bg-purple-50 text-purple-600" },
};

export function RecentActivities({ activities }: { activities: Activity[] | undefined }) {
  return (
    <Card className="flex flex-col xl:h-[529px]">
      <CardHeader title="Recent Activities" className="border-b border-line" />
      <ol className="relative min-h-0 flex-1 overflow-y-auto px-4 py-2">
        {!activities
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="my-3 h-10" />)
          : activities.length === 0
            ? <li className="py-10 text-center text-xs text-ink-subtle">Nothing in the last 7 days.</li>
            : activities.map((a, i) => {
              const { icon: Icon, tint } = KIND[a.kind];
              return (
                <li key={a.id} className="relative flex gap-3 py-3">
                  {i < activities.length - 1 && (
                    <span aria-hidden className="absolute left-[15px] top-12 h-[calc(100%-36px)] w-px bg-line" />
                  )}
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tint)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-ink">{a.title}</p>
                    <p className="mt-0.5 text-xs text-ink-subtle">Added in : {a.area}</p>
                  </div>
                  <time dateTime={a.createdAt} className="shrink-0 text-xs text-ink-subtle">
                    {formatRelativeLong(a.createdAt)}
                  </time>
                </li>
              );
            })}
      </ol>
    </Card>
  );
}

const BAR_COLORS = ["#3d5bdc", "#e0b23a", "#5ab8f0", "#7ee34a", "#ec7a2c"];

export function ActiveSpaces({ spaces }: { spaces: ActiveSpace[] | undefined }) {
  return (
    <Card className="flex flex-col xl:h-[529px]">
      <CardHeader title="Active Spaces" className="border-b border-line" />
      <ul className="flex min-h-0 flex-1 flex-col justify-around overflow-y-auto px-4 py-5">
        {!spaces
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10" />)
          : spaces.length === 0
            ? <li className="text-center text-xs text-ink-subtle">No space activity in this period.</li>
            : spaces.map((space, i) => (
              <li key={space.id} className="flex items-center gap-3">
                {space.coverUrl ? (
                  <Image
                    src={space.coverUrl}
                    alt=""
                    width={36}
                    height={36}
                    unoptimized={!space.coverUrl.startsWith("/")}
                    className="size-9 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-500">
                    <UsersRound className="size-4" />
                  </span>
                )}
                <div className="w-28 shrink-0">
                  <p className="truncate text-[13px] font-medium">{space.name}</p>
                  <p className="text-xs text-ink-subtle">{formatCount(space.members)} members</p>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${space.name} activity`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={space.activity}
                  className="relative h-6 flex-1 overflow-hidden rounded-full bg-surface-page"
                >
                  <div
                    className="flex h-full items-center rounded-full pl-0.5"
                    style={{ width: `${space.activity}%`, background: BAR_COLORS[i % BAR_COLORS.length] }}
                  >
                    <AvatarStack
                      people={space.recentAvatars.map((src, n) => ({ name: `Member ${n + 1}`, avatarUrl: src }))}
                      className="[&>span]:size-5"
                    />
                  </div>
                </div>
                <span className="w-9 shrink-0 text-right text-xs text-ink-muted">{space.activity}%</span>
              </li>
            ))}
      </ul>
    </Card>
  );
}
