"use client";

import {
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileText,
  MessageCircle,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FilterChips } from "@/components/ui/filter-chips";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { ACCESS_ORDER, ACCESS_SHORT, GROUPS, SERIES, TYPE_LABEL } from "../data/mock";
import { useContentList, useContentStats } from "../hooks/use-content";
import type { ContentFilters, ContentItem, ContentType, TierSummary } from "../types";
import { PerformanceDrawer } from "./performance-drawer";
import {
  ContentStatusBadge,
  formatWhen,
  GroupPill,
  Kicker,
  TYPE_STYLE,
  TypePill,
  TypeTile,
  useContentActions,
} from "./shared";

const TYPE_ICON = (t: ContentType, cls = "") => {
  const s = TYPE_STYLE[t];
  return (
    <span className={cn("flex size-8 items-center justify-center rounded-lg", s.pill, cls)}>
      <s.Icon className="size-4" aria-hidden />
    </span>
  );
};

function TierStrip({ label, t }: { label: string; t: TierSummary }) {
  const cells: Array<[string, string]> = [
    [t.pieces.toLocaleString("en-NG"), `Pieces for ${label}`],
    [t.members.toLocaleString("en-NG"), "Members who can see them"],
    [`${t.avgCompletion}%`, "Average completion"],
    [t.openedPerMember.toFixed(1), "Pieces opened per member"],
    [t.upgrades.toLocaleString("en-NG"), "Upgrades credited to these"],
  ];
  return (
    <dl className="mt-4 grid grid-cols-2 gap-y-4 rounded-lg bg-brand-50/60 px-5 py-4 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-brand-100">
      {cells.map(([value, caption], i) => (
        <div key={caption} className={cn("flex flex-col-reverse", i > 0 && "lg:pl-5")}>
          <dt className="mt-0.5 text-xs text-brand-500/80">{caption}</dt>
          <dd className="text-[22px] font-medium leading-7 text-brand-500">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ContentScreen() {
  const router = useRouter();
  const actions = useContentActions();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<ContentFilters, "search">>({ status: "all", type: "all", access: "everyone", group: "", series: "", page: 1, pageSize: 10 });
  const { data, isPending } = useContentList({ ...f, search: debounced });
  const { data: stats, isPending: statsPending } = useContentStats();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [performance, setPerformance] = useState<string | null>(null);
  const rows = data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const patch = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, page: 1, ...p }));
    setSelected(new Set());
  };

  const menu = (c: ContentItem): DropdownMenuItem[] => {
    const edit = { id: "edit", label: "Edit", icon: <Pencil className="size-4" aria-hidden />, onSelect: () => router.push(`/content/${c.id}/edit`) };
    const dup = { id: "dup", label: "Duplicate", icon: <Copy className="size-4" aria-hidden />, onSelect: () => actions.duplicate(c) };
    const del = { id: "delete", label: "Delete", tone: "danger" as const, divider: true, icon: <Trash2 className="size-4" aria-hidden />, onSelect: () => actions.askDelete(c) };
    if (c.status === "published")
      return [
        edit,
        { id: "open", label: "Open with replies", icon: <MessageCircle className="size-4" aria-hidden />, onSelect: () => router.push(`/content/${c.id}`) },
        { id: "perf", label: "See performance", icon: <Sparkles className="size-4" aria-hidden />, onSelect: () => setPerformance(c.id) },
        dup,
        {
          id: "pin",
          label: c.pinned ? "Unpin from Dang Hub" : "Pin to Dang Hub",
          divider: true,
          icon: c.pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />,
          onSelect: () => actions.togglePin(c),
        },
        { id: "unpublish", label: "Unpublish", icon: <EyeOff className="size-4" aria-hidden />, onSelect: () => actions.askUnpublish(c) },
        del,
      ];
    if (c.status === "scheduled")
      return [
        edit,
        { id: "now", label: "Publish now", icon: <FileText className="size-4" aria-hidden />, onSelect: () => actions.publish(c, { when: "now" }) },
        { id: "resched", label: "Reschedule", icon: <Clock className="size-4" aria-hidden />, onSelect: () => router.push(`/content/${c.id}/edit`) },
        { id: "draft", label: "Move to drafts", icon: <EyeOff className="size-4" aria-hidden />, onSelect: () => actions.askUnpublish(c) },
        dup,
        del,
      ];
    return [
      edit,
      { id: "now", label: "Publish now", icon: <FileText className="size-4" aria-hidden />, onSelect: () => actions.publish(c, { when: "now" }) },
      { id: "schedule", label: "Schedule", icon: <Clock className="size-4" aria-hidden />, onSelect: () => router.push(`/content/${c.id}/edit`) },
      dup,
      del,
    ];
  };

  const columns: DataTableColumn<ContentItem>[] = [
    {
      id: "select",
      header: (
        <Checkbox
          aria-label="Select all content on this page"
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
      headerClassName: "w-10",
      cell: (c) => (
        <Checkbox
          aria-label={`Select ${c.title}`}
          checked={selected.has(c.id)}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(c.id)) next.delete(c.id);
              else next.add(c.id);
              return next;
            })
          }
        />
      ),
    },
    {
      id: "content",
      header: "Content",
      cell: (c) => (
        <button
          type="button"
          onClick={() => router.push(c.status === "published" ? `/content/${c.id}` : `/content/${c.id}/edit`)}
          className="group flex max-w-[400px] items-center gap-4 text-left"
        >
          <TypeTile item={c} />
          <span className="min-w-0">
            <Kicker item={c} />
            <span className="mt-0.5 flex items-center gap-1.5">
              {c.pinned && <Pin className="size-3.5 shrink-0 fill-current text-brand-500" aria-label="Pinned" />}
              <span className="truncate text-[15px] font-medium text-ink group-hover:text-brand-500">{c.title}</span>
            </span>
          </span>
        </button>
      ),
    },
    { id: "type", header: "Type", cell: (c) => <TypePill type={c.type} /> },
    { id: "group", header: "Group", cell: (c) => <GroupPill group={c.group} /> },
    {
      id: "date",
      header: "Date",
      cell: (c) => <span className="whitespace-nowrap text-ink-muted">{c.publishAt ? formatWhen(c.publishAt) : "Not scheduled"}</span>,
    },
    {
      id: "views",
      header: "Views",
      cell: (c) => (c.status === "published" ? <span className="font-medium text-ink">{c.views.toLocaleString("en-NG")}</span> : <span className="text-ink-subtle">—</span>),
    },
    {
      id: "replies",
      header: "Replies",
      cell: (c) =>
        c.status === "published" ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <MessageCircle className="size-4 text-ink-muted" aria-hidden />
            <span className="sr-only">Replies:</span>
            {c.replies.toLocaleString("en-NG")}
          </span>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    { id: "status", header: "Status", cell: (c) => <ContentStatusBadge status={c.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12",
      cell: (c) => (
        <DropdownMenu
          label={`Actions for ${c.title}`}
          width={240}
          triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
          trigger={<MoreVertical className="size-4" aria-hidden />}
          items={menu(c)}
        />
      ),
    },
  ];

  const selectedItems = rows.filter((r) => selected.has(r.id));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Published"
          loading={statsPending}
          value={String(stats?.published ?? "")}
          icon={FileText}
          tone="brand"
          trend={{ changePercent: stats?.publishedChange ?? 0, periodLabel: "vs last month" }}
          trendText={`+${stats?.publishedChange ?? 0}`}
        />
        <StatCard
          label="Scheduled"
          loading={statsPending}
          value={String(stats?.scheduled ?? "")}
          icon={Clock}
          tone="success"
          trend={{ changePercent: stats?.queuedThisWeek ?? 0, periodLabel: "vs last month" }}
          trendText={`+${stats?.queuedThisWeek ?? 0} queued`}
        />
        <StatCard
          label="Views this month"
          loading={statsPending}
          value={stats?.viewsThisMonth.toLocaleString("en-NG") ?? ""}
          icon={Eye}
          tone="pink"
          trend={{ changePercent: stats?.viewsChange ?? 0, periodLabel: "vs last month" }}
        />
        <StatCard
          label="Replies this month"
          loading={statsPending}
          value={stats?.repliesThisMonth.toLocaleString("en-NG") ?? ""}
          icon={MessageCircle}
          tone="success"
          trend={{ changePercent: stats?.repliesChange ?? 0, periodLabel: "vs last month" }}
          trendText={`${(stats?.repliesChange ?? 0) >= 0 ? "+" : ""}${stats?.repliesChange ?? 0}`}
        />
      </div>

      <Card className="p-5 sm:p-6">
        <FilterChips
          ariaLabel="Filter by status"
          value={f.status}
          onChange={(status) => patch({ status })}
          options={[
            { value: "all", label: "All", count: data?.statusCounts.all },
            { value: "published", label: "Published", count: data?.statusCounts.published },
            { value: "scheduled", label: "Scheduled", count: data?.statusCounts.scheduled },
            { value: "draft", label: "Drafts", count: data?.statusCounts.draft },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div role="tablist" aria-label="Tier" className="flex flex-wrap items-center gap-1.5">
            {ACCESS_ORDER.map((a) => {
              const active = f.access === a;
              return (
                <button
                  key={a}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => patch({ access: a })}
                  className={cn(
                    "inline-flex h-9 items-center gap-2 rounded-md px-3 text-[13px] transition-colors",
                    active ? "bg-white font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)] ring-1 ring-line" : "text-ink-muted hover:bg-surface-page hover:text-ink"
                  )}
                >
                  {a !== "everyone" && <span aria-hidden className={cn("size-1.5 rounded-full", active ? "bg-ink" : "bg-ink-subtle")} />}
                  {ACCESS_SHORT[a]}
                  <span className={cn("rounded px-1.5 text-[11px] leading-5", active ? "bg-brand-50 text-brand-500" : "bg-surface-page text-ink-subtle")}>
                    {data?.accessCounts[a] ?? "·"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
            <Eye className="size-3.5" aria-hidden /> Engagement below is for this tier only
          </p>
        </div>
        {f.access !== "everyone" && data && <TierStrip label={ACCESS_SHORT[f.access]} t={data.tier} />}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search content"
            placeholder="Search content"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Type"
            value={f.type}
            onChange={(type) => patch({ type })}
            trigger={f.type === "all" ? "Type" : `Type: ${TYPE_LABEL[f.type]}`}
            className="w-auto min-w-[110px]"
            menuClassName="w-[300px]"
            align="end"
            options={[
              { value: "all", label: "All types", count: data?.typeCounts.all },
              { value: "video", label: "Video", count: data?.typeCounts.video, icon: TYPE_ICON("video"), divider: true },
              { value: "audio", label: "Audio", count: data?.typeCounts.audio, icon: TYPE_ICON("audio") },
              { value: "read", label: "Read", count: data?.typeCounts.read, icon: TYPE_ICON("read") },
            ]}
          />
          <OptionPicker
            label="Group"
            value={f.group}
            onChange={(group: string) => patch({ group })}
            trigger={f.group || "Group"}
            className="w-auto min-w-[110px]"
            menuClassName="w-[260px]"
            align="end"
            options={[
              { value: "", label: "All groups" },
              // The design's groups, plus any others the API reports.
              ...[...new Set([...GROUPS, ...Object.keys(data?.groupCounts ?? {})])].filter(Boolean).map((g, i) => ({ value: g, label: g, count: data?.groupCounts[g] ?? 0, divider: i === 0 })),
            ]}
          />
          <OptionPicker
            label="Series"
            value={f.series}
            onChange={(series: string) => patch({ series })}
            trigger={f.series || "Series"}
            className="w-auto min-w-[110px]"
            menuClassName="w-[280px]"
            align="end"
            options={[
              { value: "", label: "Any series" },
              ...[...new Set([...SERIES, ...Object.keys(data?.seriesCounts ?? {})])].filter(Boolean).map((x, i) => ({ value: x, label: x, count: data?.seriesCounts[x] ?? 0, divider: i === 0 })),
            ]}
          />
        </div>

        {selected.size > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-brand-50 px-4 py-2.5 text-sm">
            <span className="font-medium text-brand-700">{selected.size} selected</span>
            {selectedItems.length === 1 && (
              <button type="button" onClick={() => selectedItems[0] && actions.askDelete(selectedItems[0])} className="font-medium text-danger hover:underline">
                Delete
              </button>
            )}
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-muted hover:text-ink">
              Clear selection
            </button>
          </div>
        )}

        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={rows}
            getRowId={(c) => c.id}
            isLoading={isPending}
            minWidth={1080}
            emptyState={
              debounced || f.status !== "all" || f.type !== "all" || f.group || f.series
                ? "No content matches these filters."
                : "Nothing here yet. Create your first piece of content."
            }
          />
        </div>
        {data && data.totalItems > 0 && (
          <div className="mt-5">
            <TableFooter
              page={data.page}
              totalPages={data.totalPages}
              pageSize={data.pageSize}
              onPageChange={(page) => setF((x) => ({ ...x, page }))}
              onPageSizeChange={(pageSize) => patch({ pageSize })}
            />
          </div>
        )}
      </Card>

      <PerformanceDrawer
        id={performance}
        onClose={() => setPerformance(null)}
        onUnpublish={(item) => {
          setPerformance(null);
          actions.askUnpublish(item);
        }}
      />
      {actions.dialogs}
    </div>
  );
}
