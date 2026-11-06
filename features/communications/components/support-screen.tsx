"use client";

import { CircleCheck, Clock, Eye, Flag, Inbox } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { FilterChips } from "@/components/ui/filter-chips";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table-footer";
import { PLANS } from "@/features/members/data/mock";
import { adminStore, person } from "@/features/settings/data/mock";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { categoryStore, ME_ID } from "../data/mock";
import { useSupportStats, useTickets } from "../hooks/use-communications";
import type { Ticket, TicketFilters, TicketPriority, TicketScope } from "../types";
import { CategoryTile, PRIORITY_DOT, PRIORITY_LABEL, PriorityBadge, TicketStatusBadge, updatedAgo } from "./shared";

export const planName = (plan: Ticket["member"]["plan"]) => PLANS[plan].name.replace("DANG", "Dang");
export const categoryName = (id: string) => categoryStore.find((c) => c.id === id)?.name ?? "Other";

/** Admins who answer tickets (everyone but the owner), plus you. */
export function supportAgents() {
  return [...adminStore.filter((a) => a.role !== "owner").map((a) => person(a.id)!), person(ME_ID)!].map((p) => ({
    ...p,
    role: adminStore.find((a) => a.id === p.id)?.role === "moderator" ? "Spaces and learning" : p.id === ME_ID ? "You" : p.role,
  }));
}

export function AssigneeCell({ id }: { id: string | null }) {
  const p = person(id);
  if (!p) return <Badge tone="warning">Unassigned</Badge>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-ink">
      <Avatar name={p.name} src={p.avatarUrl} className="size-7" /> {p.short}
    </span>
  );
}

const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

export function SupportScreen() {
  const stats = useSupportStats();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<TicketFilters, "search">>({ scope: "all", categoryId: "", priority: "all", assigneeId: "", page: 1, pageSize: 10 });
  const { data, isPending } = useTickets({ ...f, search: debounced });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const rows = data?.items ?? [];
  const now = data?.now ?? 0;
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const patch = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, page: 1, ...p }));
    setSelected(new Set());
  };
  const agents = supportAgents();

  const columns: DataTableColumn<Ticket>[] = [
    {
      id: "select",
      headerClassName: "w-10",
      header: (
        <Checkbox
          aria-label="Select all tickets on this page"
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
      cell: (t) => (
        <Checkbox
          aria-label={`Select ${t.id}`}
          checked={selected.has(t.id)}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(t.id)) next.delete(t.id);
              else next.add(t.id);
              return next;
            })
          }
        />
      ),
    },
    {
      id: "ticket",
      header: "Ticket",
      cell: (t) => (
        <Link href={`/communications/support/${t.id}`} className="group block max-w-[175px]">
          <span className="block text-xs text-ink-subtle">{t.id}</span>
          <span className="block truncate font-medium text-ink group-hover:text-brand-500">{t.subject}</span>
          <span className="block truncate text-xs text-ink-subtle">{t.messages.find((m) => m.from === "member")?.body}</span>
        </Link>
      ),
    },
    {
      id: "member",
      header: "Member",
      cell: (t) => (
        <span className="flex items-center gap-2.5">
          <Avatar name={t.member.name} src={t.member.avatarUrl} className="size-9" />
          <span className="min-w-0 leading-tight">
            <span className="block max-w-[110px] truncate font-medium text-ink">{t.member.name}</span>
            <span className="text-xs text-ink-subtle">{planName(t.member.plan)}</span>
          </span>
        </span>
      ),
    },
    { id: "category", header: "Category", cell: (t) => <span className="block max-w-[120px] truncate" title={categoryName(t.categoryId)}>{categoryName(t.categoryId)}</span> },
    { id: "priority", header: "Priority", cell: (t) => <PriorityBadge priority={t.priority} /> },
    { id: "assignee", header: "Assignee", cell: (t) => <AssigneeCell id={t.assigneeId} /> },
    { id: "updated", header: "Updated", cell: (t) => <span className="whitespace-nowrap">{updatedAgo(t.updatedAt, now)}</span> },
    { id: "status", header: "Status", cell: (t) => <TicketStatusBadge status={t.status} /> },
    {
      id: "open",
      header: <span className="sr-only">Open</span>,
      className: "w-12",
      cell: (t) => (
        <Link href={`/communications/support/${t.id}`} aria-label={`Open ${t.id}`} className="inline-flex rounded-md p-1.5 text-ink-muted hover:bg-black/5">
          <Eye className="size-4" aria-hidden />
        </Link>
      ),
    },
  ];

  const s = stats.data;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open tickets" loading={stats.isPending} value={String(s?.open ?? "")} icon={Inbox} tone="brand" trend={{ changePercent: s?.openChange ?? 0, periodLabel: "vs last week" }} trendText={`+${s?.openChange ?? 0}`} />
        <StatCard label="Unassigned" loading={stats.isPending} value={String(s?.unassigned ?? "")} icon={Flag} tone="pink" trend={{ changePercent: s?.unassignedChange ?? 0, periodLabel: "vs last week" }} trendText={`+${s?.unassignedChange ?? 0}`} />
        <StatCard label="Average first reply" loading={stats.isPending} value={fmtMinutes(s?.firstReplyMinutes ?? 0)} icon={Clock} tone="success" trend={{ changePercent: s?.fasterByMinutes ?? 0, periodLabel: "vs last week" }} trendText={`${s?.fasterByMinutes ?? 0}m faster`} />
        <StatCard label="Resolved this week" loading={stats.isPending} value={String(s?.resolvedThisWeek ?? "")} icon={CircleCheck} tone="warning" trend={{ changePercent: s?.resolvedChange ?? 0, periodLabel: "vs last week" }} trendText={`+${s?.resolvedChange ?? 0}`} />
      </div>

      <Card className="p-5 sm:p-6">
        <FilterChips<TicketScope>
          ariaLabel="Which tickets"
          value={f.scope}
          onChange={(scope) => patch({ scope })}
          options={[
            { value: "all", label: "All", count: data?.scopeCounts.all },
            { value: "unassigned", label: "Unassigned", count: data?.scopeCounts.unassigned },
            { value: "mine", label: "Assigned to me", count: data?.scopeCounts.mine },
            { value: "resolved", label: "Resolved", count: data?.scopeCounts.resolved },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search tickets"
            placeholder="Search by member, subject or ticket ID"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Category"
            value={f.categoryId}
            onChange={(categoryId) => patch({ categoryId })}
            trigger={f.categoryId ? categoryName(f.categoryId) : "Category"}
            className="w-auto min-w-[110px] max-w-[220px]"
            menuClassName="w-[280px]"
            align="end"
            options={[
              { value: "", label: "All categories", count: data?.categoryCounts[""] },
              ...categoryStore.map((c, i) => ({ value: c.id, label: c.name, count: data?.categoryCounts[c.id] ?? 0, divider: i === 0, icon: <CategoryTile icon={c.icon} color={c.color} size="sm" /> })),
            ]}
          />
          <OptionPicker
            label="Priority"
            value={f.priority}
            onChange={(priority) => patch({ priority })}
            trigger={f.priority === "all" ? "Priority" : PRIORITY_LABEL[f.priority]}
            className="w-auto min-w-[100px]"
            menuClassName="w-[200px]"
            align="end"
            options={[
              { value: "all", label: "All priorities" },
              ...(["high", "normal", "low"] as TicketPriority[]).map((p, i) => ({ value: p, label: PRIORITY_LABEL[p], count: data?.priorityCounts[p], divider: i === 0, icon: <span aria-hidden className={cn("size-2.5 rounded-full", PRIORITY_DOT[p])} /> })),
            ]}
          />
          <OptionPicker
            label="Assignee"
            value={f.assigneeId}
            onChange={(assigneeId) => patch({ assigneeId })}
            trigger={f.assigneeId === "none" ? "Unassigned" : f.assigneeId ? (person(f.assigneeId)?.short ?? "Assignee") : "Assignee"}
            className="w-auto min-w-[110px]"
            menuClassName="w-[270px]"
            align="end"
            searchPlaceholder="Search admins"
            options={[
              { value: "", label: "Anyone" },
              { value: "none", label: "Unassigned", count: data?.assigneeCounts.none ?? 0, divider: true, icon: <span aria-hidden className="size-2.5 rounded-full bg-[#c2701f]" /> },
              ...agents.map((p, i) => ({ value: p.id, label: p.name, description: p.role, count: data?.assigneeCounts[p.id] ?? 0, divider: i === 0, icon: <Avatar name={p.name} src={p.avatarUrl} className="size-7" /> })),
            ]}
          />
        </div>
        {selected.size > 0 && (
          <div className="mt-4 flex items-center gap-4 rounded-lg bg-brand-50 px-4 py-2.5 text-sm">
            <span className="font-medium text-brand-700">{selected.size} selected</span>
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-muted hover:text-ink">
              Clear selection
            </button>
          </div>
        )}
        <div className="mt-4">
          <DataTable columns={columns} rows={rows} getRowId={(t) => t.id} isLoading={isPending} minWidth={1040} emptyState={f.scope === "mine" ? "Nothing is assigned to you." : "No tickets match."} />
        </div>
        {data && data.totalItems > 0 && (
          <div className="mt-5">
            <TableFooter page={data.page} totalPages={data.totalPages} pageSize={data.pageSize} onPageChange={(page) => setF((x) => ({ ...x, page }))} onPageSizeChange={(pageSize) => patch({ pageSize })} />
          </div>
        )}
      </Card>
    </div>
  );
}
