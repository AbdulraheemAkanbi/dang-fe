"use client";

import { CalendarDays, Heart, SquarePlus, Timer, UsersRound, Wifi } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useEventsOverview } from "../hooks/use-events";
import type { DangEvent } from "../types";
import { EventsTableCard } from "./all-events";
import { RANGES, rangeBounds, useEventsUi, type RangeId } from "./events-shell";
import { formatTimeRange } from "./format";
import { FormatBadge } from "./shared";

function minutesSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
}

function CardTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h2 className="text-lg font-medium">{title}</h2>
      {action}
    </div>
  );
}

const viewAll = "rounded-md bg-surface-page px-3 py-1.5 text-sm font-medium text-ink hover:bg-line";

function LiveNow({ event }: { event: DangEvent | null | undefined }) {
  const [liked, setLiked] = useState(false);
  return (
    <Card className="flex flex-col">
      <CardTitle title="Live Now" action={<Link href="/events/live" className={viewAll}>View All</Link>} />
      {event === undefined ? (
        <Skeleton className="m-5 h-48" />
      ) : event === null ? (
        <p className="m-5 rounded-lg bg-surface-page py-14 text-center text-sm text-ink-subtle">Nothing is live right now.</p>
      ) : (
        <div className="flex flex-col gap-5 p-5 sm:flex-row">
          <div className="relative h-48 overflow-hidden rounded-xl bg-ink sm:h-auto sm:w-[46%]">
            {event.coverUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
            )}
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-sm text-danger">
              <span className="size-1.5 rounded-full bg-danger" /> Live
            </span>
            <button
              type="button"
              aria-pressed={liked}
              aria-label={liked ? "Remove from favourites" : "Add to favourites"}
              onClick={() => setLiked((v) => !v)}
              className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-white text-ink"
            >
              <Heart className={cn("size-4", liked && "fill-danger text-danger")} />
            </button>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="text-lg font-medium leading-snug">{event.title}</h3>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <UsersRound className="size-4" aria-hidden /> {event.watching ?? event.registrations} in session
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Timer className="size-4" aria-hidden /> Started {minutesSince(event.startsAt)}mins ago
              </span>
            </p>
            <div className="mt-4 flex items-center gap-2">
              <Avatar name={event.host.name} src={event.host.avatarUrl} className="size-8" />
              <p className="text-sm leading-tight">
                {event.host.name}
                <span className="block text-xs text-ink-muted">Host</span>
              </p>
            </div>
            <Link
              href={`/event-studio/${event.id}`}
              className="mt-auto inline-flex h-11 items-center justify-center rounded-full border border-line text-[15px] font-medium text-ink hover:bg-surface-page max-sm:mt-5"
            >
              Enter Control Room
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}

function Upcoming({ events }: { events: DangEvent[] | undefined }) {
  return (
    <Card>
      <CardTitle title="Upcoming Events" action={<Link href="/events/all" className={viewAll}>View All</Link>} />
      <ul className="space-y-5 p-5">
        {!events
          ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-11" />)
          : events.length === 0
            ? <li className="py-10 text-center text-sm text-ink-subtle">No upcoming events.</li>
            : events.map((e) => {
                const d = new Date(e.startsAt);
                return (
                  <li key={e.id} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] text-ink">{e.title}</p>
                      <p className="text-sm text-ink-muted">{formatTimeRange(e.startsAt, e.endsAt)}</p>
                    </div>
                    <p className="w-9 text-center text-sm leading-tight text-ink-muted">
                      <span className="block font-medium text-brand-500">
                        {d.toLocaleDateString("en-US", { month: "short", timeZone: "Africa/Lagos" }).toUpperCase()}
                      </span>
                      {d.toLocaleDateString("en-US", { day: "numeric", timeZone: "Africa/Lagos" })}
                    </p>
                    <FormatBadge format={e.format} />
                  </li>
                );
              })}
      </ul>
    </Card>
  );
}

/** Two concentric progress rings: registrations (outer) vs attendance (inner). */
function Donut({ registrations, attendance }: { registrations: number; attendance: number }) {
  const total = registrations + attendance;
  const ring = (r: number, share: number, color: string) => {
    const c = 2 * Math.PI * r;
    return (
      <>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#eef0f4" strokeWidth="4" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${c * share} ${c}`}
          transform="rotate(-90 60 60)"
        />
      </>
    );
  };
  return (
    <svg viewBox="0 0 120 120" className="size-32" role="img" aria-label={`Total ${total}: ${registrations} registrations, ${attendance} attendance`}>
      {ring(54, total ? registrations / total : 0, "#3d5bdc")}
      {ring(46, total ? attendance / total : 0, "#f59e42")}
      <text x="60" y="54" textAnchor="middle" className="fill-ink-muted text-[9px]">
        Total
      </text>
      <text x="60" y="72" textAnchor="middle" className="fill-ink text-[15px] font-semibold">
        {formatNumber(total)}
      </text>
    </svg>
  );
}

function Performance() {
  const [range, setRange] = useState<RangeId>("30d");
  const bounds = useMemo(() => rangeBounds(range), [range]);
  const { data } = useEventsOverview(bounds);
  const label = RANGES.find((r) => r.id === range)?.label;

  return (
    <Card>
      <CardTitle
        title="Performance"
        action={
          <DropdownMenu
            label="Performance period"
            triggerClassName="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm hover:bg-surface-page"
            trigger={
              <>
                <CalendarDays className="size-4" aria-hidden /> {label}
              </>
            }
            items={RANGES.map((r) => ({ id: r.id, label: r.label, onSelect: () => setRange(r.id) }))}
          />
        }
      />
      <div className="flex flex-col items-center gap-4 p-5">
        <ul className="flex gap-5 text-sm text-ink-muted">
          <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-[#3d5bdc]" />Registrations</li>
          <li className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-[#f59e42]" />Attendance</li>
        </ul>
        {data ? <Donut {...data.performance} /> : <Skeleton className="size-32 rounded-full" />}
        <dl className="grid w-full grid-cols-2 divide-x divide-line rounded-lg border border-line text-center">
          <div className="py-3">
            <dt className="text-xs text-ink-muted">Registrations</dt>
            <dd className="mt-1 text-lg font-semibold">{data ? formatNumber(data.performance.registrations) : "—"}</dd>
          </div>
          <div className="py-3">
            <dt className="text-xs text-ink-muted">Attendance</dt>
            <dd className="mt-1 text-lg font-semibold">{data ? formatNumber(data.performance.attendance) : "—"}</dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

export function EventsOverviewScreen() {
  const range = useEventsUi((s) => s.range);
  const bounds = useMemo(() => rangeBounds(range), [range]);
  const { data } = useEventsOverview(bounds);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data ? (
          <>
            <StatCard label="Total Events" value={formatNumber(data.totalEvents.value)} icon={CalendarDays} tone="brand" trend={data.totalEvents.trend} />
            <StatCard label="Total Registrations" value={formatNumber(data.totalRegistrations.value)} icon={UsersRound} tone="pink" trend={data.totalRegistrations.trend} />
            <StatCard label="Ave Attendance" value={formatNumber(data.averageAttendance.value)} icon={SquarePlus} tone="success" trend={data.averageAttendance.trend} />
            <StatCard label="Live this Week" value={formatNumber(data.liveThisWeek.value)} icon={Wifi} tone="warning" trend={data.liveThisWeek.trend} />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-card" />)
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.4fr)]">
        <LiveNow event={data ? data.liveNow : undefined} />
        <Upcoming events={data?.upcoming} />
        <Performance />
      </div>

      <EventsTableCard title="All Events" lockedBucket="all" showCount={false} />
    </div>
  );
}
