"use client";

import { Bookmark, CalendarDays, MessageCircle, Repeat2, Send } from "lucide-react";
import { useState, type ReactNode } from "react";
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

/** "45m", "3h", "2d" since it started (live) or until it starts (upcoming). */
function shortGap(iso: string, now: number) {
  const m = Math.max(1, Math.round(Math.abs(now - new Date(iso).getTime()) / 60_000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}

/** Post-style card on the Meetings & Sessions tab. Live = magenta card, upcoming = lavender. */
export function MeetingPost({
  meeting,
  now,
  selected,
  onSelect,
  menu,
  onJoin,
  onShare,
}: {
  meeting: Meeting;
  now: number;
  selected?: boolean;
  onSelect?: () => void;
  menu?: ReactNode;
  onJoin?: () => void;
  onShare?: () => void;
}) {
  const toggleLike = useToggleMeetingLike();
  const like = useLikeToggle({ liked: Boolean(meeting.liked), count: meeting.likes, toggle: () => toggleLike.mutateAsync(meeting.id) });
  const [saved, setSaved] = useState(false);
  const live = meeting.status === "live";
  return (
    <article
      onClick={onSelect}
      className={cn("cursor-pointer rounded-card border bg-white p-4 transition-colors", selected ? "border-brand-300 ring-2 ring-brand-100" : "border-line hover:border-brand-200")}
    >
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <Avatar name={meeting.hostName} src={meeting.hostAvatarUrl} className="size-10" />
          <span className="mt-2 w-px flex-1 bg-line" aria-hidden />
          <AvatarRow urls={meeting.interestedAvatars.slice(0, 2)} size="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-medium text-ink">{meeting.hostName}</p>
            <span className="flex items-center gap-1 text-sm text-ink-subtle" onClick={(e) => e.stopPropagation()}>
              <span title={live ? "Since it started" : "Until it starts"}>{shortGap(meeting.startsAt, now)}</span>
              {menu}
            </span>
          </div>
          <div className={cn("mt-2 rounded-2xl p-4", live ? "bg-[#cc4fe3] text-white" : "border border-brand-100 bg-brand-50")}>
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white", live ? "bg-danger" : "bg-brand-500")}>
              <span className="size-1.5 rounded-full bg-white" /> {live ? "Live" : "Upcoming"}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.();
              }}
              aria-pressed={selected}
              className={cn("mt-2 block text-left text-[15px] font-medium hover:underline", live ? "text-white" : "text-ink")}
            >
              {meeting.title}
            </button>
            <span className={cn("mt-0.5 block text-xs", live ? "text-white/80" : "text-ink-muted")}>Hosted by {meeting.hostName}</span>
            {!live && (
              <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                <CalendarDays className="size-3.5" aria-hidden /> {meetingWhen(meeting.startsAt)}
              </span>
            )}
            <span className="mt-3 flex items-center justify-between gap-3">
              <span className={cn("flex items-center gap-2 text-xs", live ? "text-white/90" : "text-ink-muted")}>
                <AvatarRow urls={meeting.interestedAvatars} />
                {live ? `${meeting.listening ?? 0} Listening` : `${meeting.interested} Interested`}
              </span>
              <span onClick={(e) => e.stopPropagation()}>
                {live ? (
                  <Button size="sm" className="rounded-full bg-white/20 px-4 text-white hover:bg-white/30" onClick={onJoin}>
                    Join Live
                  </Button>
                ) : (
                  <RemindButton meeting={meeting} />
                )}
              </span>
            </span>
          </div>
          <div className="mt-3 flex items-center gap-4 text-ink" onClick={(e) => e.stopPropagation()}>
            <LikeButton liked={like.liked} onClick={like.onClick} label="meeting" />
            <span className="flex items-center gap-4" aria-hidden>
              <MessageCircle className="size-5" />
              <Repeat2 className="size-5" />
            </span>
            <span className="ml-auto flex items-center gap-3">
              <button type="button" onClick={() => setSaved(!saved)} aria-pressed={saved} aria-label={saved ? "Remove bookmark" : "Bookmark"} className="rounded p-0.5 hover:bg-black/5">
                <Bookmark className={cn("size-5", saved && "fill-current text-brand-500")} aria-hidden />
              </button>
              <button type="button" onClick={onShare} aria-label="Share the session link" className="rounded p-0.5 hover:bg-black/5">
                <Send className="size-5" aria-hidden />
              </button>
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
