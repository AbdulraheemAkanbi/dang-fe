"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DangEvent } from "@/features/events/types";
import { eventsService } from "@/services/events.service";

const MIN = 60_000;
/** How early the pop-up appears, like Teams' meeting reminder. */
export const REMIND_BEFORE_MIN = 30;
/** A reminder stays up for a while after the start, in case it was missed. */
export const KEEP_AFTER_START_MIN = 10;

export interface SoonItem {
  id: string;
  kind: "event" | "live";
  title: string;
  startsAt: string;
  endsAt?: string;
  /** "Virtual", "Eko Hotel, Victoria Island", "Wealth Building". */
  where: string;
  /** Where the primary button goes. */
  href: string;
  action: string;
  /** Secondary link to the detail page. */
  detailHref: string;
  people: number;
}

/**
 * Events that are live now or start within `withinMinutes`, from the events API (`/admin/events`).
 * Fetched as soon as the signed-in shell mounts, then every minute and whenever the tab regains focus.
 * Community live rooms aren't included: the API only lists them one space at a time.
 */
export function useStartingSoon(withinMinutes = 120) {
  return useQuery({
    queryKey: ["starting-soon", withinMinutes],
    refetchInterval: MIN,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<SoonItem[]> => {
      const now = Date.now();
      const to = new Date(now + withinMinutes * MIN).toISOString();
      // `range` only returns events starting after `now`, so ones already live come from the live tab.
      const [live, upcoming] = await Promise.all([eventsService.live(), eventsService.range(new Date(now).toISOString(), to)]);
      const byId = new Map<string, DangEvent>();
      for (const e of [...live, ...upcoming]) {
        if ((e.status === "published" || e.status === "live") && e.startsAt < to) byId.set(e.id, e);
      }
      return [...byId.values()]
        .map((e): SoonItem => ({
          id: `event-${e.id}`,
          kind: e.status === "live" ? "live" : "event",
          title: e.title,
          startsAt: e.startsAt,
          endsAt: e.endsAt,
          where: e.format === "virtual" ? "Virtual" : e.venue || "Venue to be announced",
          href: e.format === "in-person" ? "/events/all" : `/event-studio/${e.id}`,
          action: e.format === "in-person" ? "View event" : e.status === "live" ? "Join studio" : "Open studio",
          detailHref: "/events/all",
          people: e.registrations,
        }))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    },
  });
}

const clock = () => Date.now();

/** Current time, re-rendering every `everyMs` so countdowns move. */
export function useNow(everyMs = 15_000) {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const t = setInterval(() => setNow(clock()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** "Starts in 12 min", "Starts at 3:00 PM", "Started 4 min ago", "Live now". */
export function countdown(item: Pick<SoonItem, "startsAt" | "endsAt">, now: number) {
  const diff = Math.round((new Date(item.startsAt).getTime() - now) / MIN);
  if (diff > 59) return `Starts at ${timeOf(item.startsAt)}`;
  if (diff > 1) return `Starts in ${diff} min`;
  if (diff >= 0) return "Starting now";
  if (-diff <= KEEP_AFTER_START_MIN) return `Started ${-diff} min ago`;
  return "Live now";
}

export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" });

interface ReminderState {
  dismissed: Record<string, true>;
  snoozedUntil: Record<string, number>;
  dismiss: (id: string) => void;
  snooze: (id: string, until: number) => void;
}

/** Dismiss/snooze survive navigation and reloads for the browser session. */
export const useReminderStore = create<ReminderState>()(
  persist(
    (set) => ({
      dismissed: {},
      snoozedUntil: {},
      dismiss: (id) => set((s) => ({ dismissed: { ...s.dismissed, [id]: true } })),
      snooze: (id, until) => set((s) => ({ snoozedUntil: { ...s.snoozedUntil, [id]: until } })),
    }),
    { name: "dang-reminders", storage: createJSONStorage(() => sessionStorage) }
  )
);
