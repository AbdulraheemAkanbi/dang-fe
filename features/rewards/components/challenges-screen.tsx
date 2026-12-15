"use client";

import { ArrowDownUp, ListFilter, MoreVertical, Timer, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useChallenges, useDeleteChallenge, useEndChallenge, usePublishChallenge } from "../hooks/use-rewards";
import type { Challenge, ChallengeFilters, ChallengeStatus } from "../types";
import { useRewardsUi } from "./rewards-shell";

const SORT_LABEL: Record<ChallengeFilters["sort"], string> = { newest: "Newest", oldest: "Oldest", participants: "Participants" };

const STATUS: Record<ChallengeStatus, { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-success" },
  draft: { label: "Draft", dot: "bg-warning" },
  upcoming: { label: "Upcoming", dot: "bg-brand-500" },
  ended: { label: "Ended", dot: "bg-ink-subtle" },
};
const TABS: ChallengeFilters["tab"][] = ["all", "draft", "upcoming", "active", "ended"];

function shortDate(iso: string, withOrdinal = false): string {
  const d = new Date(iso);
  const day = d.getDate();
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const m = month === "Sep" ? "Sept" : month;
  if (!withOrdinal) return `${day} ${m}, ${d.getFullYear()}`;
  const s = ["th", "st", "nd", "rd"][((day % 100) - 20) % 10] ?? ["th", "st", "nd", "rd"][day % 100] ?? "th";
  return `${day}${s} ${m}, ${d.getFullYear()}`;
}

function range(c: Challenge): string {
  const f = (iso: string, year: boolean) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  return `${f(c.startsAt, false)} - ${f(c.endsAt, true)}`;
}

function StatusPill({ status }: { status: ChallengeStatus }) {
  const s = STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-2 py-0.5 text-xs text-ink">
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export function ChallengesScreen() {
  const push = useToastStore((s) => s.push);
  const open = useRewardsUi((s) => s.open);
  const end = useEndChallenge();
  const publish = usePublishChallenge();
  const del = useDeleteChallenge();
  const [deleting, setDeleting] = useState<Challenge | null>(null);
  const [view, setView] = useState<ViewMode>("list");
  const [search, setSearch] = useState("");
  const [f, setF] = useState<Omit<ChallengeFilters, "search">>({ tab: "all", sort: "newest", page: 1, pageSize: 10 });
  const [ending, setEnding] = useState<Challenge | null>(null);
  const debounced = useDebouncedValue(search);
  const query = useChallenges({ ...f, search: debounced, pageSize: view === "grid" ? 9 : f.pageSize });
  // The API has no sort, so Sort By orders the page that came back.
  const rows = useMemo(() => {
    const items = [...(query.data?.items ?? [])];
    if (f.sort === "participants") return items.sort((a, b) => b.participants - a.participants);
    return items.sort((a, b) => (f.sort === "oldest" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt)));
  }, [query.data, f.sort]);
  const fail = (title: string) => (e: unknown) => push({ tone: "error", title, description: errorMessage(e) });
  const doPublish = (c: Challenge) => publish.mutate(c.id, { onSuccess: () => push({ tone: "success", title: "Challenge published", description: c.title }), onError: fail("Couldn't publish it") });

  const menu = (c: Challenge) => [
    { id: "edit", label: c.status === "ended" ? "View challenge" : "Edit challenge", onSelect: () => open({ kind: "challenge", challenge: c }) },
    ...(c.status === "draft" ? [{ id: "publish", label: "Publish", onSelect: () => doPublish(c) }] : []),
    ...(c.status === "active" || c.status === "upcoming" ? [{ id: "end", label: "End challenge", tone: "danger" as const, divider: true, onSelect: () => setEnding(c) }] : []),
    ...(c.participants === 0 ? [{ id: "delete", label: "Delete", tone: "danger" as const, divider: c.status === "draft" || c.status === "ended", onSelect: () => setDeleting(c) }] : []),
  ];

  const columns: DataTableColumn<Challenge>[] = [
    {
      id: "name",
      header: "Challenge",
      cell: (c) => (
        <span className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.coverUrl ?? "/images/good-bye.png"} alt="" className="size-[46px] shrink-0 rounded-md object-cover" />
          <span className="leading-tight">
            <span className="block font-medium text-ink">{c.title}</span>
            <span className="text-xs text-ink-muted">{c.subtitle}</span>
          </span>
        </span>
      ),
    },
    { id: "start", header: "Start Date", cell: (c) => <span className="whitespace-nowrap text-ink">{shortDate(c.startsAt, true)}</span> },
    { id: "end", header: "End Date", cell: (c) => <span className="whitespace-nowrap text-ink">{shortDate(c.endsAt)}</span> },
    { id: "points", header: "Points", cell: (c) => <span className="whitespace-nowrap text-ink">{c.points} pts</span> },
    { id: "category", header: "Category", cell: (c) => <Badge tone="violet" className="whitespace-nowrap">{c.category || "—"}</Badge> },
    { id: "status", header: "Status", cell: (c) => <StatusPill status={c.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-12",
      cell: (c) => (
        <DropdownMenu
          label={`Actions for ${c.title}`}
          triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
          trigger={<MoreVertical className="size-4" />}
          items={menu(c)}
        />
      ),
    },
  ];

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto flex items-center gap-3 text-xl font-medium">
          All Challenges
          {query.data && <span className="rounded-md bg-[#e2581c] px-2 py-0.5 text-sm font-medium text-white">{query.data.totalItems}</span>}
        </h2>
        <SearchInput aria-label="Search challenges" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setF((x) => ({ ...x, page: 1 })); }} wrapperClassName="w-full sm:w-80" />
        <ViewToggle value={view} onChange={(v) => { setView(v); setF((x) => ({ ...x, page: 1 })); }} />
        <DropdownMenu
          label="Sort challenges"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[f.sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as ChallengeFilters["sort"][]).map((s) => ({ id: s, label: SORT_LABEL[s], onSelect: () => setF((x) => ({ ...x, sort: s })) }))}
        />
        <DropdownMenu
          label="Filter by status"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
          trigger={
            <>
              <ListFilter className="size-4" aria-hidden /> {f.tab === "all" ? "All statuses" : STATUS[f.tab].label}
            </>
          }
          items={TABS.map((t) => ({ id: t, label: `${t === "all" ? "All statuses" : STATUS[t].label}${query.data?.counts[t] ? ` (${query.data.counts[t]})` : ""}`, onSelect: () => setF((x) => ({ ...x, tab: t, page: 1 })) }))}
        />
      </div>

      <div className="mt-5">
        {view === "list" ? (
          <DataTable columns={columns} rows={rows} getRowId={(c) => c.id} isLoading={query.isLoading} emptyState="No challenges yet." minWidth={900} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {query.isLoading && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[420px] rounded-xl" />)}
            {rows.map((c) => (
              <article key={c.id} className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
                <div className="relative h-56">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.coverUrl ?? "/images/good-bye.png"} alt="" className="absolute inset-0 size-full object-cover" />
                  <span className="absolute left-4 top-4 rounded-md bg-white px-2 py-1 text-xs">{STATUS[c.status].label}</span>
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <Badge tone="violet">{c.category}</Badge>
                    <span className="rounded border border-line px-1.5 py-0.5 text-[11px] text-ink-muted">{c.points}pts</span>
                  </div>
                  <h3 className="mt-3 text-lg font-medium">{c.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{c.subtitle}</p>
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-muted"><Timer className="size-4" aria-hidden />{range(c)}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-muted"><UserRound className="size-4" aria-hidden />{formatNumber(c.participants)} Participants</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {c.status === "draft" ? (
                      <button type="button" disabled={publish.isPending} onClick={() => doPublish(c)} className="h-10 rounded-md border border-line text-sm hover:bg-surface-page disabled:opacity-40">
                        Publish
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={c.status !== "active" && c.status !== "upcoming"}
                        onClick={() => setEnding(c)}
                        className="h-10 rounded-md border border-line text-sm hover:bg-surface-page disabled:opacity-40"
                      >
                        End Challenge
                      </button>
                    )}
                    <button type="button" onClick={() => open({ kind: "challenge", challenge: c })} className="h-10 rounded-md bg-black text-sm text-white hover:bg-ink">
                      {c.status === "ended" ? "View" : "Edit"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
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

      <ConfirmDialog
        open={Boolean(ending)}
        title={`End “${ending?.title}”?`}
        description="The challenge closes now. Members who completed it keep their points; everyone else stops progressing."
        confirmLabel="End challenge"
        loading={end.isPending}
        onCancel={() => setEnding(null)}
        onConfirm={() =>
          ending &&
          end.mutate(ending.id, {
            onSuccess: () => {
              push({ tone: "success", title: "Challenge ended", description: ending.title });
              setEnding(null);
            },
            onError: (e) => {
              setEnding(null);
              fail("Couldn't end it")(e);
            },
          })
        }
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete “${deleting?.title}”?`}
        description="Nobody has joined it yet, so it can be removed. This can't be undone."
        confirmLabel="Delete challenge"
        loading={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              push({ tone: "success", title: "Challenge deleted", description: deleting.title });
              setDeleting(null);
            },
            onError: (e) => {
              setDeleting(null);
              fail("Couldn't delete it")(e);
            },
          })
        }
      />
    </Card>
  );
}
