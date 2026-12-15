"use client";

import { ArrowDownUp, Eye, Mail, MoreVertical, UserX } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatMonthYear, formatRelativeLong } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useDashboardMembers } from "../hooks/use-dashboard";
import type { DashboardMember, DashboardMemberFilters, MemberPlan, MemberSort } from "../types";

const PLAN_TONE: Record<MemberPlan, NonNullable<BadgeProps["tone"]>> = {
  Free: "neutral",
  "DANG Baby": "danger",
  "DANG Boss": "success",
  "DANG Leader": "info",
  "Inner Circle": "pink",
};

const SORT_LABEL: Record<MemberSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  engagement: "Most engaged",
};

function engagementColor(value: number): string {
  if (value < 40) return "bg-danger";
  if (value < 70) return "bg-warning";
  return "bg-success";
}

function engagementText(value: number): string {
  if (value < 40) return "text-danger";
  if (value < 70) return "text-warning";
  return "text-success";
}

function Engagement({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-2">
      <span
        role="progressbar"
        aria-label="Engagement"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="h-1 w-12 overflow-hidden rounded-full bg-line"
      >
        <span className={cn("block h-full rounded-full", engagementColor(value))} style={{ width: `${value}%` }} />
      </span>
      <span className={cn("text-xs", engagementText(value))}>{value}%</span>
    </span>
  );
}

const STATUS: Record<DashboardMember["status"], { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-success" },
  inactive: { label: "Inactive", dot: "bg-ink-subtle" },
  suspended: { label: "Suspended", dot: "bg-warning" },
  banned: { label: "Banned", dot: "bg-danger" },
};

function StatusPill({ status }: { status: DashboardMember["status"] }) {
  const s = STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-[11px] text-ink">
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export function MembersCard() {
  const push = useToastStore((s) => s.push);
  const [view, setView] = useState<ViewMode>("list");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Omit<DashboardMemberFilters, "search">>({
    sort: "newest",
    page: 1,
    pageSize: 10,
  });
  const debouncedSearch = useDebouncedValue(search);
  const query = useDashboardMembers({ ...filters, search: debouncedSearch });
  const rows = query.data?.items ?? [];
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rowMenu = (m: DashboardMember) => (
    <DropdownMenu
      label={`Actions for ${m.name}`}
      triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
      trigger={<MoreVertical className="size-4" />}
      items={[
        { id: "view", label: "View profile", icon: <Eye className="size-4" />, onSelect: () => push({ tone: "info", title: `Opening ${m.name}` }) },
        { id: "message", label: "Send message", icon: <Mail className="size-4" />, onSelect: () => push({ tone: "info", title: `Message drafted for ${m.name}` }) },
        { id: "suspend", label: "Suspend member", tone: "danger", icon: <UserX className="size-4" />, onSelect: () => push({ tone: "success", title: `${m.name} suspended` }) },
      ]}
    />
  );

  const columns: DataTableColumn<DashboardMember>[] = [
    {
      id: "select",
      header: (
        <Checkbox
          aria-label="Select all members on this page"
          checked={allSelected}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              rows.forEach((r) => (allSelected ? next.delete(r.id) : next.add(r.id)));
              return next;
            })
          }
        />
      ),
      headerClassName: "w-10",
      cell: (m) => (
        <Checkbox aria-label={`Select ${m.name}`} checked={selected.has(m.id)} onChange={() => toggle(m.id)} />
      ),
    },
    {
      id: "member",
      header: "Member",
      cell: (m) => (
        <span className="flex items-center gap-3">
          <Avatar name={m.name} src={m.avatarUrl} className="size-9" />
          <span className="leading-tight">
            <span className="block text-[13px] font-medium text-ink">{m.name}</span>
            <span className="text-xs text-ink-subtle">{m.handle}</span>
          </span>
        </span>
      ),
    },
    { id: "memberId", header: "Member ID", cell: (m) => <span className="text-ink">{m.memberId}</span> },
    { id: "joined", header: "Joined", cell: (m) => <span className="text-ink">{formatMonthYear(m.joinedAt)}</span> },
    { id: "engagement", header: "Engagements", cell: (m) => <Engagement value={m.engagement} /> },
    { id: "lastActive", header: "Last Active", cell: (m) => <span className="text-ink">{formatRelativeLong(m.lastActiveAt)}</span> },
    { id: "plan", header: "Plan", cell: (m) => <Badge tone={PLAN_TONE[m.plan]}>{m.plan}</Badge> },
    { id: "status", header: "Status", cell: (m) => <StatusPill status={m.status} /> },
    { id: "actions", header: <span className="sr-only">Actions</span>, headerClassName: "w-12", cell: rowMenu },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 px-4 py-4">
        <h2 className="mr-auto text-[15px] font-medium">Members</h2>
        <SearchInput
          aria-label="Search members"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setFilters((f) => ({ ...f, page: 1 }));
          }}
          wrapperClassName="w-full sm:w-64"
        />
        <ViewToggle value={view} onChange={setView} />
        <DropdownMenu
          label="Sort members"
          align="end"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[filters.sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as MemberSort[]).map((sort) => ({
            id: sort,
            label: SORT_LABEL[sort],
            onSelect: () => setFilters((f) => ({ ...f, sort, page: 1 })),
          }))}
        />
      </div>

      {view === "list" ? (
        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(m) => m.id}
          isLoading={query.isLoading}
          emptyState="No members match your search."
        />
      ) : (
        <div className="grid gap-4 px-4 pb-2 sm:grid-cols-2 xl:grid-cols-3">
          {query.isLoading
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-lg" />)
            : rows.map((m) => (
                <div key={m.id} className="rounded-lg border border-line p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={m.name} src={m.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{m.name}</p>
                      <p className="text-xs text-ink-subtle">
                        {m.handle} · {m.memberId}
                      </p>
                    </div>
                    {rowMenu(m)}
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <Engagement value={m.engagement} />
                    <Badge tone={PLAN_TONE[m.plan]}>{m.plan}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-ink-subtle">
                    <span>Joined {formatMonthYear(m.joinedAt)}</span>
                    <StatusPill status={m.status} />
                  </div>
                </div>
              ))}
          {!query.isLoading && rows.length === 0 && (
            <p className="col-span-full py-12 text-center text-sm text-ink-subtle">No members match your search.</p>
          )}
        </div>
      )}

      {query.data && (
        <div className="border-t border-line px-4 py-4">
          <TableFooter
            page={query.data.page}
            totalPages={query.data.totalPages}
            pageSize={filters.pageSize}
            onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
            onPageSizeChange={(pageSize) => setFilters((f) => ({ ...f, pageSize, page: 1 }))}
          />
        </div>
      )}
    </Card>
  );
}
