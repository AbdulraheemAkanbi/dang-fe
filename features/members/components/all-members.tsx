"use client";

import { ArrowDownUp, MoreVertical, RefreshCw, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatRelativeLong } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useMemberList, useMemberPages, useSetMemberStatus } from "../hooks/use-members";
import type { AttentionFilter, Member, MemberFilters, MemberSort, MemberStatus } from "../types";
import { SuspendDialog } from "./member-actions";
import { MessageDrawer } from "./message-drawer";
import { EngagementBar, monthYear, PlanBadge, StatusPill } from "./shared";

const STATUSES: { value: MemberFilters["status"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
];

const SORT_LABEL: Record<MemberSort, string> = { newest: "Newest", oldest: "Oldest", engagement: "Engagement", name: "Name (A–Z)" };

const ATTENTION_LABEL: Record<AttentionFilter, string> = {
  "failed-payments": "Failed payments",
  "incomplete-profiles": "Incomplete profiles",
  flagged: "Flagged accounts",
  cancelled: "Cancelled subscriptions",
};

const GRID_PAGE = 9;

function joinedLong(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

export function AllMembersScreen({ initialAttention }: { initialAttention?: AttentionFilter }) {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const setStatus = useSetMemberStatus();
  const [view, setView] = useState<ViewMode>("list");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [messaging, setMessaging] = useState<Member | null>(null);
  const [suspending, setSuspending] = useState<Member | null>(null);
  const [f, setF] = useState<Omit<MemberFilters, "search">>({
    status: "all",
    sort: "newest",
    attention: initialAttention ?? "",
    page: 1,
    pageSize: 10,
  });
  const debounced = useDebouncedValue(search);
  const list = useMemberList({ ...f, search: debounced });
  const grid = useMemberPages({ status: f.status, sort: f.sort, attention: f.attention, search: debounced, pageSize: GRID_PAGE });
  const rows = list.data?.items ?? [];
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const counts = list.data?.counts;

  const patch = (p: Partial<MemberFilters>) => setF((x) => ({ ...x, page: 1, ...p }));

  const menu = (m: Member): DropdownMenuItem[] => [
    { id: "view", label: "View profile", onSelect: () => router.push(`/members/${m.id}`) },
    { id: "message", label: "Send message", onSelect: () => setMessaging(m) },
    { id: "membership", label: "Change membership", onSelect: () => router.push(`/members/${m.id}/membership`) },
    m.status === "suspended"
      ? { id: "reactivate", label: "Reactivate account", onSelect: () => setStatus.mutate({ id: m.id, status: "active" }, { onSuccess: () => push({ tone: "success", title: `${m.name} reactivated` }) }) }
      : { id: "suspend", label: "Suspend account", tone: "danger", onSelect: () => setSuspending(m) },
  ];

  const columns: DataTableColumn<Member>[] = [
    {
      id: "select",
      headerClassName: "w-10",
      header: (
        <Checkbox
          aria-label="Select all members on this page"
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
      cell: (m) => (
        <Checkbox
          aria-label={`Select ${m.name}`}
          checked={selected.has(m.id)}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(m.id)) next.delete(m.id);
              else next.add(m.id);
              return next;
            })
          }
        />
      ),
    },
    {
      id: "member",
      header: "Member",
      cell: (m) => (
        <Link href={`/members/${m.id}`} className="flex items-center gap-3">
          <Avatar name={m.name} src={m.avatarUrl} className="size-12" />
          <span className="leading-tight">
            <span className="block text-[15px] font-medium text-ink hover:underline">{m.name}</span>
            <span className="mt-1 block text-sm text-ink-muted">@{m.username}</span>
          </span>
        </Link>
      ),
    },
    { id: "id", header: "Member ID", cell: (m) => <span className="text-[15px] text-ink">{m.memberId}</span> },
    { id: "joined", header: "Joined", cell: (m) => <span className="whitespace-nowrap text-[15px] text-ink">{monthYear(m.joinedAt, true)}</span> },
    { id: "engagement", header: "Engagements", cell: (m) => <EngagementBar value={m.engagement} /> },
    { id: "last", header: "Last Active", cell: (m) => <span className="whitespace-nowrap text-[15px] text-ink">{formatRelativeLong(m.lastActiveAt)}</span> },
    { id: "plan", header: "Plan", cell: (m) => <PlanBadge plan={m.plan} /> },
    { id: "status", header: "Status", cell: (m) => <StatusPill status={m.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-12",
      cell: (m) => (
        <DropdownMenu
          label={`Actions for ${m.name}`}
          triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
          trigger={<MoreVertical className="size-4" />}
          items={menu(m)}
        />
      ),
    },
  ];

  const gridItems = grid.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto flex items-center gap-3 text-2xl font-medium">
          Total Members
          {counts && <span className="rounded-md bg-[#e2581c] px-2 py-0.5 text-sm font-medium text-white">{counts.all}</span>}
        </h2>
        <SearchInput
          aria-label="Search members"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            patch({});
          }}
          wrapperClassName="w-full sm:w-96"
          className="h-12"
        />
        <ViewToggle value={view} onChange={setView} />
        <DropdownMenu
          label="Sort members"
          triggerClassName="inline-flex h-12 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm text-ink hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[f.sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as MemberSort[]).map((sort) => ({ id: sort, label: SORT_LABEL[sort], onSelect: () => patch({ sort }) }))}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Member status" className="flex flex-wrap gap-3">
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="tab"
              aria-selected={f.status === s.value}
              onClick={() => {
                patch({ status: s.value });
                setSelected(new Set());
              }}
              className={cn(
                "h-10 rounded-lg border px-3 text-sm transition-colors",
                f.status === s.value ? "border-brand-100 bg-brand-50 text-brand-500" : "border-line bg-white text-ink hover:bg-surface-page"
              )}
            >
              {s.label}
              {counts && ` (${counts[s.value as MemberStatus | "all"]})`}
            </button>
          ))}
        </div>
        {f.attention && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-xs font-medium text-warning">
            {ATTENTION_LABEL[f.attention]}
            <button type="button" aria-label="Clear filter" onClick={() => { patch({ attention: "" }); router.replace("/members/all"); }} className="rounded-full p-0.5 hover:bg-black/5">
              <X className="size-3" />
            </button>
          </span>
        )}
        {selected.size > 0 && (
          <span className="ml-auto flex items-center gap-3 text-sm">
            {selected.size} selected
            <button type="button" className="font-medium text-brand-500 hover:underline" onClick={() => setSelected(new Set())}>
              Clear
            </button>
          </span>
        )}
      </div>

      <div className="mt-6">
        {list.isError ? (
          <p role="alert" className="py-12 text-center text-sm text-danger">
            Couldn&apos;t load members.{" "}
            <button type="button" className="font-medium underline" onClick={() => list.refetch()}>
              Retry
            </button>
          </p>
        ) : view === "list" ? (
          <DataTable columns={columns} rows={rows} getRowId={(m) => m.id} isLoading={list.isLoading} emptyState="No members match your filters." />
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {grid.isLoading && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[330px] rounded-xl" />)}
              {gridItems.map((m) => (
                <article key={m.id} className="rounded-xl border border-line bg-white p-5 shadow-card">
                  <div className="flex items-center justify-between">
                    <PlanBadge plan={m.plan} upper />
                    <DropdownMenu
                      label={`Actions for ${m.name}`}
                      triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
                      trigger={<MoreVertical className="size-4" />}
                      items={menu(m)}
                    />
                  </div>
                  <div className="mt-2 flex flex-col items-center text-center">
                    <Avatar name={m.name} src={m.avatarUrl} className="size-16" />
                    <h3 className="mt-3 text-lg font-medium">{m.name}</h3>
                    <p className="text-sm text-ink-muted">{formatRelativeLong(m.lastActiveAt)}</p>
                  </div>
                  <dl className="mt-4 grid grid-cols-3 divide-x divide-line rounded-lg border border-line text-center">
                    {[
                      ["Joined", joinedLong(m.joinedAt)],
                      ["Gender", m.gender],
                      ["Location", m.location.split(",")[0]],
                    ].map(([k, v]) => (
                      <div key={k} className="px-2 py-2.5">
                        <dt className="text-sm text-ink">{k}</dt>
                        <dd className="mt-0.5 truncate text-sm text-ink-muted">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <Link href={`/members/${m.id}`} className="mt-4 flex h-10 items-center justify-center rounded-lg bg-black text-sm font-medium text-white hover:bg-ink">
                    View Profile
                  </Link>
                </article>
              ))}
            </div>
            {!grid.isLoading && gridItems.length === 0 && <p className="py-12 text-center text-sm text-ink-subtle">No members match your filters.</p>}
            {grid.hasNextPage && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => void grid.fetchNextPage()}
                  disabled={grid.isFetchingNextPage}
                  className="inline-flex h-12 items-center gap-2 rounded-lg bg-ink px-5 font-medium text-white hover:bg-ink/90 disabled:opacity-60"
                >
                  {grid.isFetchingNextPage ? "Loading…" : "Load More"} <RefreshCw className={cn("size-4", grid.isFetchingNextPage && "animate-spin")} aria-hidden />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {view === "list" && list.data && list.data.totalItems > 0 && (
        <div className="mt-6">
          <TableFooter
            page={list.data.page}
            totalPages={list.data.totalPages}
            pageSize={f.pageSize}
            onPageChange={(page) => setF((x) => ({ ...x, page }))}
            onPageSizeChange={(pageSize) => patch({ pageSize })}
          />
        </div>
      )}
      <MessageDrawer member={messaging} onClose={() => setMessaging(null)} />
      <SuspendDialog member={suspending} onClose={() => setSuspending(null)} />
    </Card>
  );
}
