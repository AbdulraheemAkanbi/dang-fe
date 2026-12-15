"use client";

import { ArrowDownUp, Check, Clock, Eye, MapPin, MoreVertical, Play, Radio, Send, Trash2, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { bucketOf } from "@/services/events.service";
import { useDeleteEvent, useEventList, usePublishEvent } from "../hooks/use-events";
import type { DangEvent, EventBucket, EventFilters, EventSort } from "../types";
import { formatClock, formatCountdown, formatEventDay, formatTimeRange } from "./format";
import { EventPreviewDialog } from "./member-card";
import { useEventActions } from "./event-actions";
import { RsvpDrawer } from "./rsvp-drawer";
import { ApiError, errorMessage } from "@/services/core/api-error";
import { EventCell, EventStatusPill, FormatBadge, FORMAT_LABEL, RegistrationBar, SectionCount } from "./shared";

const BUCKETS: { value: EventBucket; label: string }[] = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "live", label: "Live" },
  { value: "drafts", label: "Drafts" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
];

const SORT_LABEL: Record<EventSort, string> = { newest: "Newest", oldest: "Oldest", registrations: "Most registrations" };

/** Checklist shown on draft cards; drives the "% complete" bar. */
export function draftChecklist(e: DangEvent): { label: string; done: boolean }[] {
  const text = e.description.replace(/<[^>]+>/g, "").trim();
  return [
    { label: "Event title", done: e.title.trim().length > 0 },
    { label: "Description", done: text.length > 0 },
    { label: "Date & time", done: Boolean(e.startsAt && e.endsAt) },
    { label: "Capacity set", done: e.capacity > 0 },
    { label: "Cover image", done: Boolean(e.coverUrl) },
  ];
}

interface EventsTableCardProps {
  title: string;
  /** Hide the bucket chips and lock to one bucket (Overview uses "all"). */
  lockedBucket?: EventBucket;
  showCount?: boolean;
}

export function EventsTableCard({ title, lockedBucket, showCount = true }: EventsTableCardProps) {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>("list");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rsvpFor, setRsvpFor] = useState<DangEvent | null>(null);
  const [previewing, setPreviewing] = useState<DangEvent | null>(null);
  const [deleting, setDeleting] = useState<DangEvent | null>(null);
  const [f, setF] = useState<Omit<EventFilters, "search">>({ bucket: lockedBucket ?? "all", sort: "newest", page: 1, pageSize: 10 });
  const debounced = useDebouncedValue(search);
  const query = useEventList({ ...f, search: debounced });
  const publish = usePublishEvent();
  const remove = useDeleteEvent();
  const more = useEventActions();
  const rows = query.data?.items ?? [];
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const doPublish = (e: DangEvent) =>
    publish.mutate(e.id, {
      onSuccess: () => push({ tone: "success", title: `“${e.title}” published` }),
      onError: (err) => push({ tone: "error", title: "Couldn't publish the event", description: errorMessage(err) }),
    });

  const menuFor = (e: DangEvent) => {
    const b = bucketOf(e);
    const items: DropdownMenuItem[] = [
      { id: "rsvp", label: "View RSVPs", icon: <Users className="size-4" />, onSelect: () => setRsvpFor(e) },
    ];
    if (b === "live")
      items.push({ id: "room", label: "Enter control room", icon: <Radio className="size-4" />, onSelect: () => router.push(`/event-studio/${e.id}`) });
    if (b === "drafts") items.push({ id: "publish", label: "Publish", icon: <Send className="size-4" />, onSelect: () => doPublish(e) });
    items.push(...more.items(e));
    if (b === "drafts" || e.registrations === 0)
      items.push({ id: "delete", label: "Delete event", tone: "danger", icon: <Trash2 className="size-4" />, onSelect: () => setDeleting(e) });
    return (
      <DropdownMenu
        label={`Actions for ${e.title}`}
        triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
        trigger={<MoreVertical className="size-4" />}
        items={items}
      />
    );
  };

  const select: DataTableColumn<DangEvent> = {
    id: "select",
    headerClassName: "w-10",
    header: (
      <Checkbox
        aria-label="Select all events on this page"
        checked={allChecked}
        onChange={() =>
          setSelected((prev) => {
            const next = new Set(prev);
            rows.forEach((r) => (allChecked ? next.delete(r.id) : next.add(r.id)));
            return next;
          })
        }
      />
    ),
    cell: (e) => <Checkbox aria-label={`Select ${e.title}`} checked={selected.has(e.id)} onChange={() => toggle(e.id)} />,
  };
  const name: DataTableColumn<DangEvent> = { id: "name", header: "Event Name", cell: (e) => <EventCell event={e} /> };
  const when: DataTableColumn<DangEvent> = {
    id: "when",
    header: "Date & Time",
    cell: (e) => (
      <span className="leading-tight">
        <span className="block whitespace-nowrap text-[15px] text-ink">{formatEventDay(e.startsAt)}</span>
        <span className="mt-1 block text-sm text-ink-muted">{formatTimeRange(e.startsAt, e.endsAt)}</span>
      </span>
    ),
  };
  const regs: DataTableColumn<DangEvent> = { id: "regs", header: "Registrations", cell: (e) => <RegistrationBar value={e.registrations} max={e.capacity} /> };
  const revenue: DataTableColumn<DangEvent> = {
    id: "revenue",
    header: "Revenue",
    cell: (e) => <span className="text-[15px] text-ink">{e.price > 0 || e.revenue ? formatMoney(e.revenue ?? e.price * e.registrations, "NGN") : "Free"}</span>,
  };
  const actions: DataTableColumn<DangEvent> = { id: "actions", header: <span className="sr-only">Actions</span>, headerClassName: "w-12", cell: menuFor };

  const columns: DataTableColumn<DangEvent>[] =
    f.bucket === "upcoming"
      ? [
          select,
          { id: "name", header: "Event Name", cell: (e) => <EventCell event={e} subtitle={formatEventDay(e.startsAt)} /> },
          {
            id: "countdown",
            header: "Countdown",
            cell: (e) => (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-xs text-ink">
                <span className="size-1.5 rounded-full bg-danger" />
                {formatCountdown(e.startsAt)}
              </span>
            ),
          },
          regs,
          { id: "status", header: "Status", cell: () => <span className="rounded bg-[#2f5aa8] px-2 py-1 text-xs font-medium text-white">Scheduled</span> },
          { id: "format", header: <span className="sr-only">Format</span>, cell: (e) => <FormatBadge format={e.format} /> },
          actions,
        ]
      : f.bucket === "past"
        ? [
            select,
            name,
            when,
            {
              id: "attendance",
              header: "Attendance",
              cell: (e) => (
                <span className="leading-tight">
                  <span className="block text-[15px] text-ink">{e.attended ?? 0} attended</span>
                  <span className="mt-1 block text-xs text-ink-subtle">of {e.capacity} capacity</span>
                </span>
              ),
            },
            revenue,
            {
              id: "replay",
              header: "Replay",
              cell: (e) => (
                <span className="leading-tight">
                  <span className="block text-[15px] text-ink">{e.replayViews ?? 0}</span>
                  <span className="mt-1 block text-xs text-ink-subtle">total views</span>
                </span>
              ),
            },
            {
              id: "status",
              header: "Status",
              cell: (e) => (
                <button
                  type="button"
                  onClick={() => more.watch(e)}
                  className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-1 text-xs font-medium text-success hover:bg-success-soft/70"
                >
                  <Play className="size-3" aria-hidden /> Watch
                </button>
              ),
            },
            actions,
          ]
        : [
            select,
            name,
            when,
            regs,
            { id: "type", header: "Type", cell: (e) => <FormatBadge format={e.format} /> },
            revenue,
            { id: "status", header: "Status", cell: (e) => <EventStatusPill event={e} /> },
            actions,
          ];

  const showCards = view === "grid" || f.bucket === "drafts";

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto flex items-center gap-3 text-xl font-medium">
          {title}
          {showCount && query.data && <SectionCount value={query.data.counts.all} />}
        </h2>
        <SearchInput
          aria-label="Search events"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setF((x) => ({ ...x, page: 1 }));
          }}
          wrapperClassName="w-full sm:w-80"
        />
        <ViewToggle value={view} onChange={setView} />
        <DropdownMenu
          label="Sort events"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[f.sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as EventSort[]).map((sort) => ({
            id: sort,
            label: SORT_LABEL[sort],
            onSelect: () => setF((x) => ({ ...x, sort, page: 1 })),
          }))}
        />
      </div>

      {!lockedBucket && (
        <div role="tablist" aria-label="Event status" className="mt-4 flex flex-wrap gap-2">
          {BUCKETS.map((b) => {
            const active = f.bucket === b.value;
            return (
              <button
                key={b.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setF((x) => ({ ...x, bucket: b.value, page: 1 }));
                  setSelected(new Set());
                }}
                className={cn(
                  "h-9 rounded-md border px-3 text-sm transition-colors",
                  active ? "border-brand-100 bg-brand-50 text-brand-500" : "border-line bg-white text-ink hover:bg-surface-page"
                )}
              >
                {b.label}
                {query.data && ` (${query.data.counts[b.value]})`}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4">
        {query.isError ? (
          <p role="alert" className="py-12 text-center text-sm text-danger">
            Couldn&apos;t load events.{" "}
            <button type="button" className="font-medium underline" onClick={() => query.refetch()}>
              Retry
            </button>
          </p>
        ) : showCards ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {query.isLoading
              ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[420px] rounded-xl" />)
              : rows.map((e) => (
                  <EventCard key={e.id} event={e} onPublish={() => doPublish(e)} publishing={publish.isPending && publish.variables === e.id} onRsvps={() => setRsvpFor(e)} onPreview={() => setPreviewing(e)} />
                ))}
            {!query.isLoading && rows.length === 0 && (
              <p className="col-span-full py-12 text-center text-sm text-ink-subtle">No events here yet.</p>
            )}
          </div>
        ) : (
          <DataTable columns={columns} rows={rows} getRowId={(e) => e.id} isLoading={query.isLoading} emptyState="No events match your filters." />
        )}
      </div>

      {query.data && query.data.totalItems > 0 && (
        <div className="mt-5">
          <TableFooter
            page={query.data.page}
            totalPages={query.data.totalPages}
            pageSize={f.pageSize}
            onPageChange={(page) => setF((x) => ({ ...x, page }))}
            onPageSizeChange={(pageSize) => setF((x) => ({ ...x, pageSize, page: 1 }))}
          />
        </div>
      )}

      <RsvpDrawer event={rsvpFor} onClose={() => setRsvpFor(null)} />
      {more.dialogs}
      <EventPreviewDialog event={previewing} onClose={() => setPreviewing(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this event?"
        description="Registrations and the event page will be removed. This can't be undone."
        confirmLabel="Delete event"
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              push({ tone: "success", title: "Event deleted" });
              setDeleting(null);
            },
            onError: (err) => {
              const target = deleting;
              setDeleting(null);
              if (err instanceof ApiError && err.status === 409) {
                push({ tone: "error", title: "People have registered for this event", description: "You can't delete it now. Cancel it instead so they're told." });
                if (bucketOf(target) === "upcoming") more.askCancel(target);
                return;
              }
              push({ tone: "error", title: "Couldn't delete the event", description: errorMessage(err) });
            },
          })
        }
      />
    </Card>
  );
}

function EventCard({
  event,
  onPublish,
  publishing,
  onRsvps,
  onPreview,
}: {
  event: DangEvent;
  onPublish: () => void;
  publishing: boolean;
  onRsvps: () => void;
  onPreview: () => void;
}) {
  const draft = event.status === "draft";
  const checklist = draftChecklist(event);
  const pct = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
      <div className="relative h-56 bg-gradient-to-b from-gray-100 to-gray-500">
        {event.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.coverUrl} alt="" className={cn("absolute inset-0 size-full object-cover", draft && "opacity-60")} />
        )}
        {draft ? (
          <>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2b2522] px-3 py-1 text-xs font-bold tracking-wide text-[#f0a33a]">
              DRAFT
            </span>
            <span className="absolute bottom-4 right-5 text-xs font-bold text-[#f0a33a]">{pct}% complete</span>
          </>
        ) : (
          <span className="absolute left-4 top-4">
            <EventStatusPill event={event} />
          </span>
        )}
      </div>
      <div className="p-5">
        <h3 className="text-lg font-medium">{event.title}</h3>
        <Badge tone="neutral" className="mt-3 border-0 bg-surface-page px-2.5 py-1 text-xs text-ink">
          {event.category}
        </Badge>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="space-y-1.5 text-sm text-ink-muted">
            <p className="flex items-center gap-2">
              <Clock className="size-4" aria-hidden />
              {formatClock(event.startsAt)} - {formatClock(event.endsAt)}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="size-4" aria-hidden />
              {event.format === "virtual" ? "Virtual" : event.venue || FORMAT_LABEL[event.format]}
            </p>
          </div>
          <p className="text-xl font-semibold text-pink-accent">{event.price ? formatMoney(event.price, "NGN") : "Free"}</p>
        </div>

        {draft ? (
          <>
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Draft completion" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-[#f0a33a]" style={{ width: `${pct}%` }} />
            </div>
            <ul className="mt-4 space-y-1.5 text-xs">
              {checklist.map((c) => (
                <li key={c.label} className={cn("flex items-center gap-2", c.done ? "text-ink-muted" : "text-danger")}>
                  <span className={cn("flex size-4 items-center justify-center rounded-full", c.done ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
                    {c.done ? <Check className="size-2.5" /> : <X className="size-2.5" />}
                  </span>
                  {c.label}
                </li>
              ))}
            </ul>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <button type="button" onClick={onPreview} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line text-ink-muted hover:bg-surface-page">
                <Eye className="size-4" aria-hidden /> Preview
              </button>
              <button
                type="button"
                onClick={onPublish}
                disabled={publishing || pct < 100}
                title={pct < 100 ? "Complete every item to publish" : undefined}
                className="h-12 rounded-full bg-brand-50 font-medium text-brand-500 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {publishing ? "Publishing…" : "Publish"}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
            <RegistrationBar value={event.registrations} max={event.capacity} />
            <button type="button" onClick={onRsvps} className="text-sm font-medium text-brand-500 hover:underline">
              View RSVPs
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

export function AllEventsScreen() {
  return <EventsTableCard title="Total Events" />;
}

