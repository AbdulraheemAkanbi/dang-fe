"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useDashboardCalendar } from "../hooks/use-dashboard";
import { AvatarStack } from "./avatar-stack";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EVENT_TINTS = ["bg-brand-50", "bg-pink-50", "bg-emerald-50"];
const TIME_ZONE = "Africa/Lagos";

/** Calendar-day key in the app's time zone, e.g. "2026-10-05". */
function dayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);
}

function formatEventTime(iso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value])
  );
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** 6×7 grid of dates covering `month`, padded with the neighbouring months. */
function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12));
}

/** Published events of the month on screen (`/admin/dashboard/calendar`). */
export function CalendarCard() {
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(dayKey(today));
  const { data: events } = useDashboardCalendar(`${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`);

  const days = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const eventDays = useMemo(() => new Set(events?.map((e) => dayKey(new Date(e.startsAt)))), [events]);
  const upcoming = useMemo(
    () =>
      (events ?? [])
        .filter((e) => dayKey(new Date(e.startsAt)) >= selected)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, 3),
    [events, selected]
  );

  const shift = (delta: number) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
  const todayKey = dayKey(today);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Calendar" className="border-b border-line" />
      <div className="px-4 pt-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shift(-1)}
            className="flex size-7 items-center justify-center rounded-md border border-line text-ink-muted hover:bg-surface-page"
          >
            <ChevronLeft className="size-4" />
          </button>
          <p className="text-[15px] font-medium" aria-live="polite">
            {monthLabel}
          </p>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shift(1)}
            className="flex size-7 items-center justify-center rounded-md border border-line text-ink-muted hover:bg-surface-page"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        <div role="grid" aria-label={monthLabel} className="mt-3 grid grid-cols-7 gap-y-1 text-center text-[13px]">
          {WEEKDAYS.map((d) => (
            <span key={d} role="columnheader" className="py-1 text-ink-muted">
              {d}
            </span>
          ))}
          {days.map((date) => {
            const key = dayKey(date);
            const inMonth = date.getMonth() === cursor.month;
            const isSelected = key === selected;
            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                aria-label={date.toDateString()}
                onClick={() => setSelected(key)}
                className={cn(
                  "relative mx-auto flex size-8 items-center justify-center rounded-md transition-colors",
                  isSelected
                    ? "bg-brand-500 font-medium text-white"
                    : inMonth
                      ? "text-ink hover:bg-surface-page"
                      : "text-ink-subtle/60 hover:bg-surface-page",
                  !isSelected && key === todayKey && "ring-1 ring-brand-200"
                )}
              >
                {date.getDate()}
                {eventDays.has(key) && !isSelected && (
                  <span aria-hidden className="absolute bottom-0.5 size-1 rounded-full bg-brand-500" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {!events ? (
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[62px] rounded-lg" />)
        ) : upcoming.length === 0 ? (
          <p className="rounded-lg bg-surface-page px-3 py-6 text-center text-xs text-ink-subtle">
            No more events this month from this day.
          </p>
        ) : (
          upcoming.map((event, i) => (
            <div
              key={event.id}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-3", EVENT_TINTS[i % EVENT_TINTS.length])}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{event.title}</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                  <CalendarDays className="size-3.5" aria-hidden />
                  {formatEventTime(event.startsAt)}
                </p>
              </div>
              <AvatarStack people={event.hosts} max={2} />
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
