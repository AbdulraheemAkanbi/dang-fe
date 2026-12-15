"use client";

import { CircleCheck, Clock, Copy, Eye, Megaphone, MoreVertical, Pencil, RotateCcw, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DecisionDialog } from "@/components/ui/decision-dialog";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatNumber } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { errorMessage } from "@/services/core/api-error";
import { CHANNEL_LABEL } from "../data/mock";
import { useAnnouncements, useCommsStats, useDeleteAnnouncement, useDuplicateAnnouncement, useRetryAnnouncement, useUnschedule } from "../hooks/use-communications";
import type { Announcement, AnnouncementFilters, Channel } from "../types";
import { AnnouncementStatusBadge, AudienceCell, ChannelChips, dateTime, shortWhen, useCommsUi } from "./shared";

const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;

export function AnnouncementsScreen() {
  const toast = useToastStore((s) => s.push);
  const setCompose = useCommsUi((s) => s.setCompose);
  const stats = useCommsStats();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<AnnouncementFilters, "search">>({ status: "all", audience: "all", channel: "all", page: 1, pageSize: 10 });
  const { data, isPending } = useAnnouncements({ ...f, search: debounced });
  const unschedule = useUnschedule();
  const del = useDeleteAnnouncement();
  const duplicate = useDuplicateAnnouncement();
  const retry = useRetryAnnouncement();
  const [cancelling, setCancelling] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const rows = data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const patch = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, page: 1, ...p }));
    setSelected(new Set());
  };
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e) });
  const dup = (a: Announcement) => duplicate.mutate(a.id, { onSuccess: (c) => (toast({ tone: "success", title: "Duplicated", description: "Saved as a draft" }), setCompose(c.id)), onError: fail("Couldn’t duplicate it") });
  const doRetry = (a: Announcement) =>
    retry.mutate(a.id, { onSuccess: () => toast({ tone: "success", icon: Megaphone, title: "Retrying the failed sends", description: a.title }), onError: fail("Couldn’t retry") });

  const menu = (a: Announcement): DropdownMenuItem[] =>
    a.status === "sent" || a.status === "sending"
      ? [
          { id: "view", label: "View", icon: icon(Eye), onSelect: () => setCompose(a.id) },
          { id: "dup", label: "Duplicate", icon: icon(Copy), onSelect: () => dup(a) },
          ...(a.failed ? [{ id: "retry", label: `Retry ${a.failed} failed`, icon: icon(RotateCcw), onSelect: () => doRetry(a) }] : []),
          { id: "delete", label: "Delete", tone: "danger" as const, divider: true, icon: icon(Trash2), onSelect: () => setDeleting(a) },
        ]
      : a.status === "failed"
        ? [
            { id: "retry", label: "Retry the failed sends", icon: icon(RotateCcw), onSelect: () => doRetry(a) },
            { id: "edit", label: "Edit", icon: icon(Pencil), onSelect: () => setCompose(a.id) },
            { id: "dup", label: "Duplicate", icon: icon(Copy), onSelect: () => dup(a) },
            { id: "delete", label: "Delete", tone: "danger" as const, divider: true, icon: icon(Trash2), onSelect: () => setDeleting(a) },
          ]
      : [
          { id: "edit", label: "Edit", icon: icon(Pencil), onSelect: () => setCompose(a.id) },
          { id: "dup", label: "Duplicate", icon: icon(Copy), onSelect: () => dup(a) },
          a.status === "scheduled"
            ? { id: "cancel", label: "Cancel the schedule", tone: "danger", divider: true, icon: icon(Clock), onSelect: () => setCancelling(a) }
            : { id: "delete", label: "Delete", tone: "danger", divider: true, icon: icon(Trash2), onSelect: () => setDeleting(a) },
        ];

  const columns: DataTableColumn<Announcement>[] = [
    {
      id: "select",
      headerClassName: "w-10",
      header: (
        <Checkbox
          aria-label="Select all on this page"
          checked={allOnPage}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              rows.forEach((r) => (allOnPage ? next.delete(r.id) : next.add(r.id)));
              return next;
            })
          }
        />
      ),
      cell: (a) => (
        <Checkbox
          aria-label={`Select ${a.title}`}
          checked={selected.has(a.id)}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(a.id)) next.delete(a.id);
              else next.add(a.id);
              return next;
            })
          }
        />
      ),
    },
    {
      id: "title",
      header: "Announcement",
      cell: (a) => (
        <button type="button" onClick={() => setCompose(a.id)} className="block max-w-[340px] text-left">
          <span className="block truncate font-medium text-ink hover:text-brand-500">{a.title || "Untitled"}</span>
          <span className="block truncate text-xs text-ink-subtle">{a.message || "—"}</span>
        </button>
      ),
    },
    { id: "audience", header: "Audience", cell: (a) => <AudienceCell audience={a.audience} /> },
    { id: "channel", header: "Channel", cell: (a) => <ChannelChips channels={a.channels} /> },
    { id: "date", header: "Date", cell: (a) => <span className="whitespace-nowrap">{a.at ? dateTime(a.at) : "Not scheduled"}</span> },
    { id: "status", header: "Status", cell: (a) => <AnnouncementStatusBadge status={a.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (a) => (
        <span className="flex items-center gap-1">
          <button type="button" aria-label={`Open ${a.title}`} onClick={() => setCompose(a.id)} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </button>
          <DropdownMenu label={`Actions for ${a.title}`} width={220} triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5" trigger={<MoreVertical className="size-4" aria-hidden />} items={menu(a)} />
        </span>
      ),
    },
  ];

  const s = stats.data;
  const selectedDrafts = rows.filter((r) => selected.has(r.id) && r.status === "draft");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sent this month" loading={stats.isPending} value={String(s?.sentThisMonth ?? "")} icon={Megaphone} tone="brand" trend={{ changePercent: s?.sentChange ?? 0, periodLabel: "vs last month" }} />
        <StatCard label="Scheduled" loading={stats.isPending} value={String(s?.scheduled ?? "")} icon={Clock} tone="success" trend={{ changePercent: s?.queuedThisWeek ?? 0, periodLabel: "vs last month" }} trendText={`+${s?.queuedThisWeek ?? 0} queued`} />
        <StatCard label="Members reached" loading={stats.isPending} value={formatNumber(s?.reached ?? 0)} icon={Users} tone="pink" trend={{ changePercent: s?.reachedChange ?? 0, periodLabel: "vs last month" }} />
        <StatCard label="Average open rate" loading={stats.isPending} value={`${s?.openRate ?? 0}%`} icon={CircleCheck} tone="warning" trend={{ changePercent: s?.openRateChange ?? 0, periodLabel: "vs last month" }} />
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search announcements"
            placeholder="Search announcements"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Status"
            value={f.status}
            onChange={(status) => patch({ status })}
            trigger={f.status === "all" ? "Status" : f.status[0]!.toUpperCase() + f.status.slice(1)}
            className="w-auto min-w-[100px]"
            menuClassName="w-[200px]"
            align="end"
            options={[
              { value: "all", label: "All statuses", count: data?.statusCounts.all },
              { value: "sent", label: "Sent", count: data?.statusCounts.sent, divider: true },
              { value: "scheduled", label: "Scheduled", count: data?.statusCounts.scheduled },
              { value: "draft", label: "Draft", count: data?.statusCounts.draft },
            ]}
          />
          <OptionPicker
            label="Audience"
            value={f.audience}
            onChange={(audience) => patch({ audience })}
            trigger={f.audience === "all" ? "Audience" : f.audience === "space" ? "A space" : "By tier"}
            className="w-auto min-w-[110px]"
            menuClassName="w-[220px]"
            align="end"
            options={[
              { value: "all", label: "All audiences" },
              { value: "tiers", label: "By membership tier", divider: true },
              { value: "space", label: "A specific space" },
            ]}
          />
          <OptionPicker
            label="Channel"
            value={f.channel}
            onChange={(channel) => patch({ channel })}
            trigger={f.channel === "all" ? "Channel" : CHANNEL_LABEL[f.channel]}
            className="w-auto min-w-[110px]"
            menuClassName="w-[200px]"
            align="end"
            options={[{ value: "all" as const, label: "Any channel" }, ...(["push", "in_app"] as Channel[]).map((c, i) => ({ value: c, label: CHANNEL_LABEL[c], divider: i === 0 }))]}
          />
        </div>

        {selected.size > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-brand-50 px-4 py-2.5 text-sm">
            <span className="font-medium text-brand-700">{selected.size} selected</span>
            {selectedDrafts.length === 1 && (
              <button type="button" onClick={() => setDeleting(selectedDrafts[0] ?? null)} className="font-medium text-danger hover:underline">
                Delete draft
              </button>
            )}
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-muted hover:text-ink">
              Clear selection
            </button>
          </div>
        )}

        <div className="mt-4">
          <DataTable columns={columns} rows={rows} getRowId={(a) => a.id} isLoading={isPending} minWidth={1000} emptyState={debounced || f.status !== "all" || f.audience !== "all" || f.channel !== "all" ? "No announcements match." : "Nothing sent yet."} />
        </div>
        {data && data.totalItems > 0 && (
          <div className="mt-5">
            <TableFooter page={data.page} totalPages={data.totalPages} pageSize={data.pageSize} onPageChange={(page) => setF((x) => ({ ...x, page }))} onPageSizeChange={(pageSize) => patch({ pageSize })} />
          </div>
        )}
      </Card>

      <DecisionDialog
        open={cancelling !== null}
        icon={<Clock className="size-5" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title="Cancel this scheduled announcement?"
        description={cancelling?.at ? `${cancelling.title} is queued for ${shortWhen(cancelling.at)}. Cancelling moves it back to drafts. If some time zones already got it, the rest are stopped.` : ""}
        confirmLabel="Cancel it"
        cancelLabel="Keep it scheduled"
        confirmVariant="primary"
        loading={unschedule.isPending}
        onCancel={() => setCancelling(null)}
        onConfirm={() =>
          cancelling &&
          unschedule.mutate(cancelling.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Schedule cancelled", description: `${cancelling.title} is back in drafts` });
              setCancelling(null);
            },
            onError: fail("Couldn’t cancel the schedule"),
          })
        }
      />
      <DecisionDialog
        open={deleting !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Delete this announcement?"
        description={deleting?.status === "draft" ? `${deleting?.title || "This draft"} will be removed permanently. This cannot be undone.` : `${deleting?.title} leaves the history. Notifications members already got stay with them. This cannot be undone.`}
        confirmLabel="Delete announcement"
        confirmVariant="danger"
        loading={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Announcement deleted", description: deleting.title });
              setDeleting(null);
              setSelected(new Set());
            },
            onError: fail("Couldn’t delete it"),
          })
        }
      />
    </div>
  );
}
