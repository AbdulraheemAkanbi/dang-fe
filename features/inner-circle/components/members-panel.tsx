"use client";

import { ArrowDownUp, ArrowRight, MoreVertical } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { FilterChips } from "@/components/ui/filter-chips";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { EngagementBar, monthYear, StatusPill } from "@/features/members/components/shared";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatRelativeLong } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useIcMembers, useRemoveIcMember } from "../hooks/use-inner-circle";
import type { IcMember, IcMemberFilters, IcMemberSort } from "../types";

const SORT_LABEL: Record<IcMemberSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  name: "Name",
  engagement: "Engagement",
};

/**
 * Inner Circle members. `compact` (Overview) hides the status chips and pager and links to the full tab.
 */
export function MembersPanel({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<IcMemberFilters, "search">>({ status: "all", sort: "newest", page: 1, pageSize: 10 });
  const filters = { ...f, search: debounced };
  const { data, isPending } = useIcMembers(filters);
  const remove = useRemoveIcMember();
  const [view, setView] = useState<ViewMode>("list");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [removing, setRemoving] = useState<IcMember[] | null>(null);
  const rows = data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((m) => selected.has(m.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rowMenu = (m: IcMember) => (
    <DropdownMenu
      label={`Actions for ${m.name}`}
      triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
      trigger={<MoreVertical className="size-4" aria-hidden />}
      items={[
        { id: "profile", label: "View profile", onSelect: () => router.push(`/members/${m.id}`) },
        { id: "remove", label: "Remove from Inner Circle", tone: "danger", divider: true, onSelect: () => setRemoving([m]) },
      ]}
    />
  );

  const columns: DataTableColumn<IcMember>[] = [
    {
      id: "select",
      header: (
        <Checkbox
          aria-label="Select all members on this page"
          checked={allOnPage}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              rows.forEach((m) => (allOnPage ? next.delete(m.id) : next.add(m.id)));
              return next;
            })
          }
        />
      ),
      headerClassName: "w-10",
      cell: (m) => <Checkbox aria-label={`Select ${m.name}`} checked={selected.has(m.id)} onChange={() => toggle(m.id)} />,
    },
    {
      id: "member",
      header: "Member",
      cell: (m) => (
        <Link href={`/members/${m.id}`} className="group flex items-center gap-3">
          <Avatar name={m.name} src={m.avatarUrl} className="size-10" />
          <span>
            <span className="block text-[15px] font-medium text-ink group-hover:text-brand-500">{m.name}</span>
            <span className="block text-xs text-ink-muted">@{m.username}</span>
          </span>
        </Link>
      ),
    },
    { id: "id", header: "Member ID", cell: (m) => <span className="text-ink">{m.memberId}</span> },
    { id: "joined", header: "Joined", cell: (m) => <span className="whitespace-nowrap text-ink">{monthYear(m.joinedAt, true)}</span> },
    { id: "engagement", header: "Engagements", cell: (m) => <EngagementBar value={m.engagement} /> },
    { id: "last", header: "Last Active", cell: (m) => <span className="whitespace-nowrap text-ink">{formatRelativeLong(m.lastActiveAt)}</span> },
    { id: "status", header: "Status", cell: (m) => <StatusPill status={m.status} /> },
    { id: "actions", header: <span className="sr-only">Actions</span>, className: "w-12", cell: rowMenu },
  ];

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 text-lg font-medium lg:mr-auto">
          {compact ? "All Members" : "Total Members"}
          {!compact && data && (
            <span className="rounded-md bg-[#e8622c] px-2 py-0.5 text-xs font-medium text-white">{data.counts.all}</span>
          )}
        </h2>
        <SearchInput
          aria-label="Search members"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setF((x) => ({ ...x, page: 1 }));
          }}
          wrapperClassName="w-full sm:w-72"
        />
        <ViewToggle value={view} onChange={setView} />
        <DropdownMenu
          label="Sort members"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[f.sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as IcMemberSort[]).map((sort) => ({
            id: sort,
            label: SORT_LABEL[sort],
            onSelect: () => setF((x) => ({ ...x, sort, page: 1 })),
          }))}
        />
      </div>

      {!compact && data && (
        <div className="mt-4">
          <FilterChips
            ariaLabel="Filter by status"
            value={f.status}
            onChange={(status) => {
              setF((x) => ({ ...x, status, page: 1 }));
              setSelected(new Set());
            }}
            options={[
              { value: "all", label: "All", count: data.counts.all },
              { value: "active", label: "Active", count: data.counts.active },
              { value: "inactive", label: "Inactive", count: data.counts.inactive },
              { value: "suspended", label: "Suspended", count: data.counts.suspended },
            ]}
          />
        </div>
      )}

      {selected.size > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-brand-50 px-4 py-2.5 text-sm">
          <span className="font-medium text-brand-700">{selected.size} selected</span>
          <button
            type="button"
            onClick={() => setRemoving(rows.filter((m) => selected.has(m.id)))}
            className="font-medium text-danger hover:underline"
          >
            Remove from Inner Circle
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-muted hover:text-ink">
            Clear selection
          </button>
        </div>
      )}

      <div className="mt-4">
        {view === "list" ? (
          <DataTable columns={columns} rows={rows} getRowId={(m) => m.id} isLoading={isPending} minWidth={880} emptyState="No members match your search." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {rows.map((m) => (
              <li key={m.id} className="relative rounded-card border border-line p-4 text-center">
                <div className="absolute right-2 top-2">{rowMenu(m)}</div>
                <Avatar name={m.name} src={m.avatarUrl} className="mx-auto size-14" />
                <Link href={`/members/${m.id}`} className="mt-2 block font-medium text-ink hover:text-brand-500">
                  {m.name}
                </Link>
                <p className="text-xs text-ink-muted">@{m.username} • {m.memberId}</p>
                <div className="mt-3 flex items-center justify-center gap-3">
                  <EngagementBar value={m.engagement} />
                  <StatusPill status={m.status} />
                </div>
              </li>
            ))}
            {rows.length === 0 && !isPending && <li className="col-span-full py-10 text-center text-sm text-ink-subtle">No members match your search.</li>}
          </ul>
        )}
      </div>

      {data && data.totalItems > 0 && (
        <div className="mt-5">
          {compact ? (
            <Link href="/community/inner-circle/members" className="inline-flex items-center gap-1 text-sm text-brand-500 hover:underline">
              View all {data.totalItems} members <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <TableFooter
              page={data.page}
              totalPages={data.totalPages}
              pageSize={data.pageSize}
              onPageChange={(page) => setF((x) => ({ ...x, page }))}
              onPageSizeChange={(pageSize) => setF((x) => ({ ...x, pageSize, page: 1 }))}
            />
          )}
        </div>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={removing?.length === 1 ? `Remove ${removing[0]?.name} from the Inner Circle?` : `Remove ${removing?.length ?? 0} members from the Inner Circle?`}
        description="They lose access to the circle chat and sessions. Their DANG account and membership plan are not changed."
        confirmLabel="Remove"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            for (const m of removing) await remove.mutateAsync(m.id);
            toast({ tone: "success", title: removing.length === 1 ? `${removing[0]?.name} removed` : `${removing.length} members removed` });
            setSelected(new Set());
          } catch {
            toast({ tone: "error", title: "Couldn’t remove member", description: "Please try again." });
          } finally {
            setRemoving(null);
          }
        }}
      />
    </Card>
  );
}
