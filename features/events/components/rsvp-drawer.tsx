"use client";

import { ArrowLeft, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAttendees } from "../hooks/use-events";
import type { DangEvent } from "../types";

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone: "Africa/Lagos", month: "short", day: "numeric" });
}

/** RSVP list for one event. */
export function RsvpDrawer({ event, onClose }: { event: DangEvent | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(event)} onClose={onClose} label="RSVPs" placement="right" className="max-w-[500px]">
      {event && <Body event={event} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ event, onClose }: { event: DangEvent; onClose: () => void }) {
  const { data, isLoading } = useAttendees(event.id);
  const [q, setQ] = useState("");
  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((a) => !s || a.name.toLowerCase().includes(s) || a.username.toLowerCase().includes(s));
  }, [data, q]);

  return (
    <>
      <header className="flex items-center gap-3 border-b border-line px-5 py-4">
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-8 items-center justify-center rounded-md hover:bg-black/5">
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{event.title}</h2>
          <p className="text-xs text-ink-muted">RSVPs · {shortDate(event.startsAt)}</p>
        </div>
        <span className="rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold text-ink">{event.registrations} Going</span>
      </header>
      <div className="px-5 pt-4">
        <label className="relative block">
          <span className="sr-only">Search attendees</span>
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search attendees..."
            className="h-11 w-full rounded-full border border-line bg-surface-page pl-10 pr-4 text-sm outline-none focus:border-brand-500"
          />
        </label>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-5 py-2">
        {isLoading &&
          Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="py-3">
              <Skeleton className="h-11" />
            </li>
          ))}
        {!isLoading && visible.length === 0 && (
          <li className="py-12 text-center text-sm text-ink-subtle">{q ? "No attendees match your search." : "No RSVPs yet."}</li>
        )}
        {visible.map((a) => (
          <li key={a.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
            <Avatar name={a.name} src={a.avatarUrl} online={a.online} className="size-11" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] text-ink">{a.name}</p>
              <p className="truncate text-sm text-ink-muted">@{a.username}</p>
            </div>
            <span className="rounded bg-success-soft px-2 py-0.5 text-xs font-medium text-success">Going</span>
          </li>
        ))}
      </ul>
      {data && data.length < event.registrations && (
        <p className="border-t border-line px-5 py-3 text-xs text-ink-subtle">
          Showing {data.length} of {event.registrations} RSVPs
        </p>
      )}
    </>
  );
}
