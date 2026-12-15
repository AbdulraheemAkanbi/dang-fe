"use client";

import { Bookmark, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin, MoreVertical, PencilLine, UserRound, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AvatarStack } from "@/features/dashboard/components/avatar-stack";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useEventRange } from "../hooks/use-events";
import type { DangEvent } from "../types";
import { formatCardDate, formatClock } from "./format";
import { QuickCreateDialog } from "./quick-create-dialog";
import { RsvpDrawer } from "./rsvp-drawer";
import { EventPreviewDialog } from "./member-card";
import { FORMAT_LABEL } from "./shared";

const DAY = 86_400_000;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Tone = "online" | "inperson" | "hybrid" | "inner" | "leader";
const TONES: Record<Tone, { label: string; dot: string; bar: string }> = {
  online: { label: "Online Event", dot: "bg-emerald-400", bar: "border-emerald-400 bg-emerald-50" },
  hybrid: { label: "Hybrid Event", dot: "bg-gray-400", bar: "border-gray-400 bg-gray-100" },
  inperson: { label: "In-person Event", dot: "bg-red-400", bar: "border-red-300 bg-red-50" },
  inner: { label: "Inner Circle Event", dot: "bg-amber-500", bar: "border-amber-400 bg-amber-50" },
  leader: { label: "DANG Leader Event", dot: "bg-blue-400", bar: "border-blue-400 bg-blue-50" },
};

function toneOf(e: DangEvent): Tone {
  if (e.visibility === "inner-circle") return "inner";
  if (/leader/i.test(e.category) || /leader/i.test(e.title)) return "leader";
  return e.format === "virtual" ? "online" : e.format === "hybrid" ? "hybrid" : "inperson";
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Greedy lane packing so overlapping multi-day bars stack instead of colliding. */
function packLanes(events: DangEvent[], weekStart: Date) {
  const placed: { event: DangEvent; from: number; to: number; lane: number }[] = [];
  const laneEnds: number[] = [];
  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (const event of sorted) {
    const from = Math.max(0, Math.floor((startOfDay(new Date(event.startsAt)).getTime() - weekStart.getTime()) / DAY));
    const to = Math.min(6, Math.floor((startOfDay(new Date(event.endsAt)).getTime() - weekStart.getTime()) / DAY));
    let lane = laneEnds.findIndex((end) => end < from);
    if (lane === -1) lane = laneEnds.push(to) - 1;
    else laneEnds[lane] = to;
    placed.push({ event, from, to: Math.max(from, to), lane });
  }
  return { placed, lanes: laneEnds.length };
}

interface Popover {
  event: DangEvent;
  top: number;
  left: number;
}

export function EventsCalendarScreen() {
  const [view, setView] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [popover, setPopover] = useState<Popover | null>(null);
  const [quickDate, setQuickDate] = useState<string | null>(null);
  const [rsvpFor, setRsvpFor] = useState<DangEvent | null>(null);
  const [previewing, setPreviewing] = useState<DangEvent | null>(null);
  const jumpRef = useRef<HTMLInputElement>(null);

  const weekStart = startOfWeek(anchor);
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const gridStart = view === "week" ? weekStart : startOfWeek(monthStart);
  const days = view === "week" ? 7 : 42;
  const from = gridStart.toISOString();
  const to = addDays(gridStart, days).toISOString();
  const { data, isLoading } = useEventRange(from, to);
  const upcoming = useEventRange(new Date().toISOString(), addDays(new Date(), 60).toISOString());

  const shift = (dir: number) => {
    setPopover(null);
    setAnchor((a) => (view === "week" ? addDays(a, dir * 7) : new Date(a.getFullYear(), a.getMonth() + dir, 1)));
  };

  const title =
    view === "week"
      ? `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${addDays(weekStart, 6).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const openPopover = (event: DangEvent, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const width = 300;
    setPopover({
      event,
      top: Math.min(r.bottom + 6, window.innerHeight - 280),
      left: Math.max(8, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - width - 8)),
    });
  };

  useEffect(() => {
    if (!popover) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      setPopover(null);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [popover]);

  const todayKey = ymd(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative mr-auto">
          <button
            type="button"
            onClick={() => jumpRef.current?.showPicker()}
            className="inline-flex items-center gap-2 rounded-md text-lg text-ink hover:bg-black/5"
          >
            {title} <ChevronDown className="size-4" aria-hidden />
          </button>
          <input
            ref={jumpRef}
            type="date"
            tabIndex={-1}
            aria-label="Jump to date"
            className="pointer-events-none absolute inset-0 opacity-0"
            onChange={(e) => e.target.value && setAnchor(new Date(`${e.target.value}T12:00`))}
          />
        </div>
        <DropdownMenu
          label="Calendar view"
          triggerClassName="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm hover:bg-surface-page"
          trigger={
            <>
              {view === "week" ? "Week" : "Month"} <ChevronDown className="size-4" aria-hidden />
            </>
          }
          items={[
            { id: "week", label: "Week", onSelect: () => setView("week") },
            { id: "month", label: "Month", onSelect: () => setView("month") },
          ]}
        />
        <button type="button" onClick={() => setAnchor(new Date())} className="h-9 rounded-md border border-line bg-white px-3 text-sm hover:bg-surface-page">
          Today
        </button>
        <button type="button" aria-label="Previous" onClick={() => shift(-1)} className="flex size-9 items-center justify-center rounded-md hover:bg-black/5">
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" aria-label="Next" onClick={() => shift(1)} className="flex size-9 items-center justify-center rounded-md hover:bg-black/5">
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-7 border-b border-line">
            {WEEKDAYS.map((d, i) => (
              <div key={d} className="px-2 py-3 text-center text-sm text-ink-muted">
                {view === "week" ? `${d} · ${addDays(weekStart, i).getDate()}` : d}
              </div>
            ))}
          </div>
          {isLoading ? (
            <Skeleton className="m-4 h-[480px]" />
          ) : view === "week" ? (
            <WeekGrid events={data ?? []} weekStart={weekStart} todayKey={todayKey} onEvent={openPopover} onEmpty={(d) => setQuickDate(ymd(d))} />
          ) : (
            <MonthGrid events={data ?? []} gridStart={gridStart} month={anchor.getMonth()} todayKey={todayKey} onEvent={openPopover} onEmpty={(d) => setQuickDate(ymd(d))} />
          )}
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
        {(Object.keys(TONES) as Tone[]).map((t) => (
          <li key={t} className="flex items-center gap-2">
            <span className={cn("size-3 rounded-full", TONES[t].dot)} />
            {TONES[t].label}
          </li>
        ))}
      </ul>

      <section>
        <h2 className="text-lg font-medium">Upcoming Events</h2>
        <div className="mt-3 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {upcoming.isLoading && Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
          {upcoming.data
            ?.filter((e) => e.status === "published")
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
            .slice(0, 3)
            .map((e) => <UpcomingCard key={e.id} event={e} onOpen={() => setPreviewing(e)} />)}
        </div>
      </section>

      {popover && (
        <>
          <button type="button" aria-label="Close event details" className="fixed inset-0 z-40 cursor-default" onClick={() => setPopover(null)} />
          <div
            role="dialog"
            aria-label={popover.event.title}
            style={{ top: popover.top, left: popover.left, width: 300 }}
            className="fixed z-50 rounded-xl border border-line bg-white p-4 shadow-xl"
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Open preview"
                onClick={() => {
                  setPreviewing(popover.event);
                  setPopover(null);
                }}
                className="flex size-8 items-center justify-center rounded-full border border-line hover:bg-surface-page"
              >
                <PencilLine className="size-4" />
              </button>
              <DropdownMenu
                label="More actions"
                align="start"
                triggerClassName="flex size-8 items-center justify-center rounded-full border border-line hover:bg-surface-page"
                trigger={<MoreVertical className="size-4" />}
                items={[
                  { id: "rsvp", label: "View RSVPs", icon: <Users className="size-4" />, onSelect: () => { setRsvpFor(popover.event); setPopover(null); } },
                ]}
              />
              <button type="button" aria-label="Close" onClick={() => setPopover(null)} className="ml-auto flex size-8 items-center justify-center rounded-full bg-surface-page hover:bg-line">
                <X className="size-4" />
              </button>
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm text-danger">
              <span className={cn("size-2 rounded-full", TONES[toneOf(popover.event)].dot)} />
              {popover.event.category || TONES[toneOf(popover.event)].label}
            </p>
            <p className="mt-1 font-medium">{popover.event.title}</p>
            <div className="mt-3 space-y-2 text-sm text-ink-muted">
              <p className="flex items-center gap-2"><UserRound className="size-4" aria-hidden />{popover.event.host.name}</p>
              <p className="flex items-center gap-2">
                <Clock className="size-4" aria-hidden />
                {new Date(popover.event.startsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })},{" "}
                {formatClock(popover.event.startsAt)} to {formatClock(popover.event.endsAt)}
              </p>
              <p className="flex items-center gap-2 break-all">
                <ExternalLink className="size-4 shrink-0" aria-hidden />
                {popover.event.venue || FORMAT_LABEL[popover.event.format]}
              </p>
            </div>
            {popover.event.registrations > 0 && (
              <div className="mt-3">
                <AvatarStack
                  max={4}
                  people={["/images/signin-image-6.png", "/images/signin-image-12.jpg", "/images/signin-image-14.png", "/images/signin-image-3.png"].map((src, i) => ({ name: `Attendee ${i + 1}`, avatarUrl: src }))}
                  className="[&>span]:size-8"
                />
              </div>
            )}
          </div>
        </>
      )}

      <QuickCreateDialog date={quickDate} onClose={() => setQuickDate(null)} />
      <RsvpDrawer event={rsvpFor} onClose={() => setRsvpFor(null)} />
      <EventPreviewDialog event={previewing} onClose={() => setPreviewing(null)} />
    </div>
  );
}

interface GridProps {
  events: DangEvent[];
  todayKey: string;
  onEvent: (e: DangEvent, el: HTMLElement) => void;
  onEmpty: (d: Date) => void;
}

function EventBar({ event, onClick, className, style }: { event: DangEvent; onClick: (el: HTMLElement) => void; className?: string; style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      onClick={(e) => onClick(e.currentTarget)}
      style={style}
      className={cn("relative z-10 m-1 min-w-0 rounded-md border-l-[3px] px-2 py-1 text-left hover:brightness-95", TONES[toneOf(event)].bar, className)}
    >
      <span className="block truncate text-xs font-medium text-ink">{event.title}</span>
      <span className="block truncate text-[10px] text-ink-subtle">
        {formatClock(event.startsAt)} · {event.format === "virtual" ? "Online" : FORMAT_LABEL[event.format]}
      </span>
    </button>
  );
}

function WeekGrid({ events, weekStart, todayKey, onEvent, onEmpty }: GridProps & { weekStart: Date }) {
  const { placed, lanes } = useMemo(() => packLanes(events, weekStart), [events, weekStart]);
  const rows = Math.max(lanes, 8);
  return (
    <div className="grid grid-cols-7" style={{ gridTemplateRows: `repeat(${rows}, minmax(56px, auto))` }}>
      {Array.from({ length: rows * 7 }, (_, i) => {
        const col = i % 7;
        const day = addDays(weekStart, col);
        return (
          <button
            key={i}
            type="button"
            aria-label={`Add event on ${day.toDateString()}`}
            onClick={() => onEmpty(day)}
            style={{ gridColumn: col + 1, gridRow: Math.floor(i / 7) + 1 }}
            className={cn("border-b border-r border-line/70 hover:bg-brand-50/40", col === 6 && "border-r-0", ymd(day) === todayKey && "bg-brand-50/30")}
          />
        );
      })}
      {placed.map(({ event, from, to, lane }) => (
        <EventBar
          key={event.id}
          event={event}
          onClick={(el) => onEvent(event, el)}
          style={{ gridColumn: `${from + 1} / ${to + 2}`, gridRow: lane + 1 }}
          className={to === from ? "max-w-[calc(100%-8px)]" : undefined}
        />
      ))}
    </div>
  );
}

function MonthGrid({ events, gridStart, month, todayKey, onEvent, onEmpty }: GridProps & { gridStart: Date; month: number }) {
  return (
    <div className="grid grid-cols-7">
      {Array.from({ length: 42 }, (_, i) => {
        const day = addDays(gridStart, i);
        const key = ymd(day);
        const dayEvents = events.filter((e) => ymd(new Date(e.startsAt)) <= key && ymd(new Date(e.endsAt)) >= key);
        return (
          <div key={key} className={cn("min-h-28 border-b border-r border-line/70 p-1", i % 7 === 6 && "border-r-0", day.getMonth() !== month && "bg-surface-page/60")}>
            <button
              type="button"
              aria-label={`Add event on ${day.toDateString()}`}
              onClick={() => onEmpty(day)}
              className={cn("flex size-7 items-center justify-center rounded-full text-xs hover:bg-brand-50", key === todayKey ? "bg-brand-500 font-medium text-white hover:bg-brand-500" : "text-ink-muted")}
            >
              {day.getDate()}
            </button>
            {dayEvents.slice(0, 2).map((e) => (
              <EventBar key={e.id} event={e} onClick={(el) => onEvent(e, el)} className="mx-0 block w-full" />
            ))}
            {dayEvents.length > 2 && <p className="px-1 text-[11px] text-ink-muted">+{dayEvents.length - 2} more</p>}
          </div>
        );
      })}
    </div>
  );
}

function UpcomingCard({ event, onOpen }: { event: DangEvent; onOpen: () => void }) {
  const seats = Math.max(0, event.capacity - event.registrations);
  return (
    <button type="button" onClick={onOpen} className="flex overflow-hidden rounded-xl border border-line bg-[#f7f7f3] text-left hover:border-brand-200">
      <span className="relative block w-36 shrink-0 bg-ink">
        {event.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        <span aria-hidden className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/50 text-white">
          <Bookmark className="size-3.5" />
        </span>
        <span className={cn("absolute bottom-2 left-2 flex items-center gap-1 text-xs font-medium", seats < 10 ? "text-[#ff8a65]" : "text-emerald-300")}>
          <span className="size-1.5 rounded-full bg-current" /> {seats} seats left
        </span>
      </span>
      <span className="min-w-0 space-y-1.5 p-4">
        <span className="block font-medium leading-snug text-ink">{event.title}</span>
        <span className="flex items-center gap-1.5 text-xs text-ink-muted"><CalendarDays className="size-3.5 text-brand-500" aria-hidden />{formatCardDate(event.startsAt)}</span>
        <span className="flex items-center gap-1.5 text-xs text-ink-muted"><MapPin className="size-3.5 text-brand-500" aria-hidden />{event.format === "virtual" ? "Virtual" : event.venue}</span>
        <span className="flex items-center gap-1.5 text-xs text-ink-muted"><Users className="size-3.5 text-brand-500" aria-hidden />{event.cohosts[0] ?? event.host.name}</span>
      </span>
    </button>
  );
}
