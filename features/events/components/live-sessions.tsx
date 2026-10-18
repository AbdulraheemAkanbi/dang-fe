"use client";

import { ArrowDownUp, Timer, UsersRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { cn } from "@/lib/cn";
import { useLiveEvents } from "../hooks/use-events";
import type { DangEvent } from "../types";
import { formatElapsed } from "./format";
import { RsvpDrawer } from "./rsvp-drawer";
import { SectionCount } from "./shared";

/** Re-renders every `ms` so elapsed timers tick. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

type LiveSort = "newest" | "watching";
const SORT_LABEL: Record<LiveSort, string> = { newest: "Newest", watching: "Most watched" };

export function LiveSessionsScreen() {
  const { data, isLoading, isError, refetch } = useLiveEvents();
  const [q, setQ] = useState("");
  const [view, setView] = useState<ViewMode>("grid");
  const [sort, setSort] = useState<LiveSort>("newest");
  const [rsvpFor, setRsvpFor] = useState<DangEvent | null>(null);
  const now = useNow();

  const events = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? [])
      .filter((e) => !s || e.title.toLowerCase().includes(s))
      .sort((a, b) => (sort === "watching" ? (b.watching ?? 0) - (a.watching ?? 0) : b.startsAt.localeCompare(a.startsAt)));
  }, [data, q, sort]);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto flex items-center gap-3 text-xl font-medium">
          Live {data && <SectionCount value={data.length} />}
        </h2>
        <SearchInput aria-label="Search live sessions" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} wrapperClassName="w-full sm:w-80" />
        <ViewToggle value={view} onChange={setView} />
        <DropdownMenu
          label="Sort live sessions"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as LiveSort[]).map((s) => ({ id: s, label: SORT_LABEL[s], onSelect: () => setSort(s) }))}
        />
      </div>

      {isError ? (
        <p role="alert" className="py-12 text-center text-sm text-danger">
          Couldn&apos;t load live sessions.{" "}
          <button type="button" className="font-medium underline" onClick={() => refetch()}>
            Retry
          </button>
        </p>
      ) : (
        <div className={cn("mt-5 grid gap-6", view === "grid" && "lg:grid-cols-2")}>
          {isLoading && Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-[600px] rounded-xl" />)}
          {!isLoading && events.length === 0 && (
            <p className="col-span-full rounded-lg bg-surface-page py-16 text-center text-sm text-ink-subtle">
              {q ? "No live sessions match your search." : "No sessions are live right now."}
            </p>
          )}
          {events.map((e) => (
            <LiveCard key={e.id} event={e} now={now} horizontal={view === "list"} onAttendees={() => setRsvpFor(e)} />
          ))}
        </div>
      )}
      <RsvpDrawer event={rsvpFor} onClose={() => setRsvpFor(null)} />
    </Card>
  );
}

function LiveCard({ event, now, horizontal, onAttendees }: { event: DangEvent; now: number; horizontal: boolean; onAttendees: () => void }) {
  const started = new Date(event.startsAt).getTime();
  return (
    <article className={cn("overflow-hidden rounded-xl border border-line bg-white shadow-card", horizontal && "sm:flex")}>
      <div className={cn("relative h-72 bg-ink", horizontal && "sm:h-auto sm:w-2/5")}>
        {event.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-lg text-danger">
          <span className="size-2 rounded-full bg-danger" /> Live
        </span>
        <span className="absolute right-5 top-5 rounded-md bg-black/70 px-2.5 py-1 text-white" aria-label="Time elapsed">
          <span className="text-lg font-medium tabular-nums">{formatElapsed(now - started)}</span> <span className="text-sm">elapsed</span>
        </span>
        <p className="absolute bottom-5 left-5 text-white">
          <span className="text-2xl font-semibold">{event.watching ?? 0}</span> Watching
        </p>
      </div>
      <div className="flex-1 p-5">
        <h3 className="text-xl font-medium">{event.title}</h3>
        <span className="mt-3 inline-block rounded bg-surface-page px-2.5 py-1 text-sm text-ink">{event.category}</span>
        <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
          <UsersRound className="size-4" aria-hidden /> {event.watching ?? 0} in session
        </p>
        <p className="mt-2 flex items-center gap-2 text-sm text-ink-muted">
          <Timer className="size-4" aria-hidden /> Started {Math.round((now - started) / 60_000)}mins ago
        </p>
        <div className="mt-4 flex items-center gap-2">
          <Avatar name={event.host.name} src={event.host.avatarUrl} className="size-8" />
          <p className="text-sm leading-tight">
            {event.host.name}
            <span className="block text-xs text-ink-muted">Host</span>
          </p>
        </div>
        <div className="mt-5 flex items-center gap-4">
          <Link
            href={`/event-studio/${event.id}`}
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-danger-soft text-base font-medium text-danger hover:bg-danger/15"
          >
            Enter Control Room
          </Link>
          <button
            type="button"
            aria-label="View attendees"
            onClick={onAttendees}
            className="flex size-12 items-center justify-center rounded-full border border-line text-ink hover:bg-surface-page"
          >
            <UsersRound className="size-5" />
          </button>
        </div>
      </div>
    </article>
  );
}
