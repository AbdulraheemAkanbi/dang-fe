"use client";

import { CalendarClock, ChevronDown, Radio, Users, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { countdown, KEEP_AFTER_START_MIN, REMIND_BEFORE_MIN, timeOf, useNow, useReminderStore, useStartingSoon, type SoonItem } from "../hooks/use-starting-soon";

const MIN = 60_000;
const SNOOZE = [5, 10, 15] as const;

function SnoozeMenu({ item, now, onSnooze }: { item: SoonItem; now: number; onSnooze: (until: number) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const start = new Date(item.startsAt).getTime();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-surface-page"
      >
        Snooze <ChevronDown className="size-3.5" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute bottom-full right-0 z-10 mb-1.5 w-44 rounded-lg border border-line bg-white p-1 shadow-lg">
          {SNOOZE.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSnooze(now + m * MIN);
              }}
              className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-surface-page"
            >
              {m} minutes
            </button>
          ))}
          {start - now > 2 * MIN && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSnooze(start - MIN);
              }}
              className="block w-full rounded-md border-t border-line px-3 py-2 text-left text-sm hover:bg-surface-page"
            >
              1 minute before
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ReminderCard({ item, now }: { item: SoonItem; now: number }) {
  const { dismiss, snooze } = useReminderStore();
  const started = new Date(item.startsAt).getTime() <= now;
  const Icon = item.kind === "live" ? Radio : CalendarClock;
  return (
    <div role="alertdialog" aria-label={`${item.title} ${countdown(item, now).toLowerCase()}`} className="pointer-events-auto relative overflow-hidden rounded-xl border border-line bg-white shadow-[0_12px_32px_rgb(0_0_0/0.16)]">
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", started ? "bg-danger" : "bg-brand-500")} />
      <div className="p-4 pl-5">
        <div className="flex items-start gap-3">
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", started ? "bg-danger-soft text-danger" : "bg-brand-50 text-brand-500")}>
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn("text-xs font-medium", started ? "text-danger" : "text-brand-500")}>{countdown(item, now)}</p>
            <p className="mt-0.5 truncate text-[15px] font-medium text-ink">{item.title}</p>
            <p className="mt-0.5 truncate text-xs text-ink-subtle">
              {timeOf(item.startsAt)}
              {item.endsAt && ` – ${timeOf(item.endsAt)}`} · {item.where}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-ink-subtle">
              <Users className="size-3" aria-hidden /> {item.people.toLocaleString("en-NG")} {item.kind === "live" && !started ? "interested" : "registered"}
            </p>
          </div>
          <button type="button" onClick={() => dismiss(item.id)} aria-label={`Dismiss reminder for ${item.title}`} className="-mr-1 -mt-1 rounded-md p-1 text-ink-subtle hover:bg-black/5 hover:text-ink">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-end gap-2">
          <SnoozeMenu item={item} now={now} onSnooze={(until) => snooze(item.id, until)} />
          <button type="button" onClick={() => dismiss(item.id)} className="h-9 rounded-lg px-3 text-sm font-medium text-ink-muted hover:bg-black/5">
            Dismiss
          </button>
          <Link href={item.href} onClick={() => dismiss(item.id)} className={cn("inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium text-white", started ? "bg-danger hover:bg-danger/90" : "bg-brand-500 hover:bg-brand-700")}>
            {item.action}
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Teams-style meeting reminders, top right of every dashboard page: anything starting within
 * 30 minutes (or that started in the last 10) pops up until it is joined, snoozed or dismissed.
 */
export function ReminderStack() {
  const { data } = useStartingSoon(REMIND_BEFORE_MIN + 1);
  const now = useNow();
  const { dismissed, snoozedUntil } = useReminderStore();
  const due = (data ?? []).filter((i) => {
    const start = new Date(i.startsAt).getTime();
    return start - now <= REMIND_BEFORE_MIN * MIN && now - start <= KEEP_AFTER_START_MIN * MIN && !dismissed[i.id] && (snoozedUntil[i.id] ?? 0) <= now;
  });
  if (!due.length) return null;
  const shown = due.slice(0, 2);
  return (
    <section aria-label="Starting soon" className="pointer-events-none fixed right-4 top-20 z-40 flex w-[380px] max-w-[calc(100vw-2rem)] flex-col gap-3">
      {shown.map((i) => (
        <ReminderCard key={i.id} item={i} now={now} />
      ))}
      {due.length > shown.length && (
        <p className="pointer-events-auto self-end rounded-full bg-ink px-3 py-1 text-xs text-white">
          +{due.length - shown.length} more starting soon
        </p>
      )}
    </section>
  );
}
