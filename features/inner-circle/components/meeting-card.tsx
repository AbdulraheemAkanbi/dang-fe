"use client";

import { CalendarDays, Send } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useRemindMeeting } from "../hooks/use-inner-circle";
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

/** Re-sends the reminder to everyone who tapped "Remind me" (asks first: it notifies members). */
export function RemindButton({ meeting, className }: { meeting: Meeting; className?: string }) {
  const remind = useRemindMeeting();
  const toast = useToastStore((s) => s.push);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <>
      <Button size="sm" className={cn("rounded-full px-4", className)} onClick={() => setOpen(true)} disabled={meeting.interested === 0} title={meeting.interested === 0 ? "Nobody has asked for a reminder yet" : undefined}>
        Remind them
      </Button>
      <ConfirmDialog
        open={open}
        tone="primary"
        title={`Remind ${meeting.interested} ${meeting.interested === 1 ? "member" : "members"}?`}
        description={`Everyone who tapped “Remind me” on ${meeting.title} gets a notification now.`}
        confirmLabel="Send reminder"
        loading={remind.isPending}
        onCancel={() => setOpen(false)}
        onConfirm={() =>
          remind.mutate(
            { id: meeting.id, message },
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Reminder sent", description: meeting.title });
                setOpen(false);
                setMessage("");
              },
              onError: (e) => toast({ tone: "error", title: "Couldn’t send the reminder", description: errorMessage(e) }),
            }
          )
        }
      >
        <textarea
          rows={2}
          maxLength={500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Add a short message (optional)"
          aria-label="Reminder message"
          className="block w-full resize-none rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-500"
        />
      </ConfirmDialog>
    </>
  );
}

const STATUS_LABEL: Record<Meeting["status"], string> = { live: "Live", upcoming: "Upcoming", past: "Ended", draft: "Draft", cancelled: "Cancelled" };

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
        {meeting.status === "upcoming" && <RemindButton meeting={meeting} />}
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

/** Post-style card on the Meetings & Sessions tab. Live = magenta card, the rest lavender. */
export function MeetingPost({
  meeting,
  now,
  selected,
  onSelect,
  menu,
  onJoin,
  joining,
  onShare,
  action,
}: {
  meeting: Meeting;
  now: number;
  selected?: boolean;
  onSelect?: () => void;
  menu?: ReactNode;
  onJoin?: () => void;
  joining?: boolean;
  onShare?: () => void;
  /** Replaces the card's button (Publish on drafts, Recording on past sessions). */
  action?: ReactNode;
}) {
  const live = meeting.status === "live";
  const faded = meeting.status === "cancelled" || meeting.status === "past";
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
              {(live || meeting.status === "upcoming") && <span title={live ? "Since it started" : "Until it starts"}>{shortGap(meeting.startsAt, now)}</span>}
              {menu}
            </span>
          </div>
          <div className={cn("mt-2 rounded-2xl p-4", live ? "bg-[#cc4fe3] text-white" : faded ? "border border-line bg-surface-page" : "border border-brand-100 bg-brand-50")}>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white",
                live ? "bg-danger" : faded ? "bg-ink-muted" : meeting.status === "draft" ? "bg-ink" : "bg-brand-500"
              )}
            >
              <span className="size-1.5 rounded-full bg-white" /> {STATUS_LABEL[meeting.status]}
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
            {meeting.cancelReason && <span className="mt-1 block text-xs text-ink-muted">Cancelled: {meeting.cancelReason}</span>}
            <span className="mt-3 flex items-center justify-between gap-3">
              <span className={cn("flex items-center gap-2 text-xs", live ? "text-white/90" : "text-ink-muted")}>
                <AvatarRow urls={meeting.interestedAvatars} />
                {live ? `${meeting.listening ?? 0} Listening` : `${meeting.interested} Interested`}
              </span>
              <span onClick={(e) => e.stopPropagation()}>
                {action ??
                  (live ? (
                    <Button size="sm" loading={joining} className="rounded-full bg-white/20 px-4 text-white hover:bg-white/30" onClick={onJoin}>
                      Join Live
                    </Button>
                  ) : meeting.status === "upcoming" ? (
                    <RemindButton meeting={meeting} />
                  ) : null)}
              </span>
            </span>
          </div>
          {onShare && meeting.status !== "draft" && meeting.status !== "cancelled" && (
            <div className="mt-3 flex items-center justify-end text-ink" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={onShare} aria-label="Copy the session link" className="rounded p-0.5 hover:bg-black/5">
                <Send className="size-5" aria-hidden />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
