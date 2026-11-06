"use client";

import { CalendarDays, MessageCircle, Repeat2 } from "lucide-react";
import { LikeButton, useLikeToggle } from "@/components/ui/like-button";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useToggleMeetingReminder, useToggleMeetingLike } from "../hooks/use-inner-circle";
import type { Meeting } from "../types";

const TZ = "Africa/Lagos";

/** "Tomorrow • 7:00 PM" / "Wed, 05 Oct 2026, 06:30 PM" */
export function meetingWhen(iso: string, long = false, now = new Date()): string {
  const d = new Date(iso);
  const t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  const key = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: TZ });
  if (!long) {
    if (key(d) === key(now)) return `Today • ${t}`;
    if (key(d) === key(new Date(now.getTime() + 86_400_000))) return `Tomorrow • ${t}`;
  }
  const date = d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
  return `${date}, ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TZ })}`;
}

export function AvatarRow({ urls, size = "size-6" }: { urls: readonly string[]; size?: string }) {
  return (
    <span className="flex -space-x-2" aria-hidden>
      {urls.slice(0, 3).map((u, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={`${u}-${i}`} src={u} alt="" className={cn(size, "rounded-full object-cover ring-2 ring-white")} />
      ))}
    </span>
  );
}

export function RemindButton({ meeting, className }: { meeting: Meeting; className?: string }) {
  const toggle = useToggleMeetingReminder();
  const toast = useToastStore((s) => s.push);
  return (
    <Button
      size="sm"
      variant={meeting.reminded ? "outline-brand" : "primary"}
      loading={toggle.isPending}
      aria-pressed={meeting.reminded}
      className={cn("rounded-full px-4", className)}
      onClick={() =>
        toggle.mutate(meeting.id, {
          onSuccess: () =>
            toast({
              tone: "success",
              title: meeting.reminded ? "Reminder removed" : "Reminder set",
              description: meeting.reminded ? undefined : `We’ll remind you before ${meeting.title}.`,
            }),
        })
      }
    >
      {meeting.reminded ? "Reminder on" : "Remind Me"}
    </Button>
  );
}

/** Feature card used on Overview ("Upcoming circle session") and the Meetings tab. */
export function MeetingHighlight({ meeting, label }: { meeting: Meeting; label?: string }) {
  const live = meeting.status === "live";
  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white",
          live ? "bg-danger" : "bg-brand-500"
        )}
      >
        <span className="size-1.5 rounded-full bg-white" /> {live ? "Live now" : (label ?? "Upcoming")}
      </span>
      <h3 className="mt-2.5 text-[15px] font-medium text-ink">{meeting.title}</h3>
      <p className="mt-1 text-xs text-ink-muted">Hosted by {meeting.hostName}</p>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
        <CalendarDays className="size-3.5" aria-hidden /> {meetingWhen(meeting.startsAt)}
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-xs text-ink-muted">
          <AvatarRow urls={meeting.interestedAvatars} />
          {meeting.interested} Interested
        </span>
        {!live && <RemindButton meeting={meeting} />}
      </div>
    </div>
  );
}

/** Post-style card on the Meetings & Sessions tab. */
export function MeetingPost({ meeting }: { meeting: Meeting }) {
  const toggleLike = useToggleMeetingLike();
  const like = useLikeToggle({ liked: Boolean(meeting.liked), count: meeting.likes, toggle: () => toggleLike.mutateAsync(meeting.id) });
  return (
    <article className="rounded-card border border-line bg-white p-4">
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <Avatar name={meeting.hostName} src={meeting.hostAvatarUrl} className="size-10" />
          <span className="mt-2 w-px flex-1 bg-line" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium text-ink">{meeting.hostName}</p>
          <div className="mt-2 max-w-[560px]">
            <MeetingHighlight meeting={meeting} />
          </div>
          <div className="mt-3 flex items-center gap-4 text-ink">
            <LikeButton liked={like.liked} onClick={like.onClick} label="meeting" />
            <span className="flex items-center gap-4" aria-hidden>
              <MessageCircle className="size-5" />
              <Repeat2 className="size-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            {meeting.replies} replies • {like.count} {like.count === 1 ? "Like" : "Likes"}
          </p>
        </div>
      </div>
    </article>
  );
}
