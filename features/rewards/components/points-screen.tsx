"use client";

import { ArrowDownUp, FileDown, MoreVertical } from "lucide-react";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Switch } from "@/components/ui/switch";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useActions, useDeleteAction, useExportActions, usePatchAction } from "../hooks/use-rewards";
import type { ActionFilters, PointAction, PointActionInput } from "../types";
import { useRewardsUi } from "./rewards-shell";
import { CategoryTag, PointsInput, frequencyLabel } from "./shared";

const SORT_LABEL: Record<ActionFilters["sort"], string> = { newest: "Newest", points: "Points", name: "Name" };

export function PointsScreen() {
  const push = useToastStore((s) => s.push);
  const open = useRewardsUi((s) => s.open);
  const patch = usePatchAction();
  const remove = useDeleteAction();
  const [search, setSearch] = useState("");
  const [f, setF] = useState<Omit<ActionFilters, "search">>({ sort: "newest", page: 1, pageSize: 10 });
  const [deleting, setDeleting] = useState<PointAction | null>(null);
  const debounced = useDebouncedValue(search);
  // The API has no sort, so Sort By orders the page that came back.
  const query = useActions({ ...f, sort: "newest", search: debounced });
  const exportCsv = useExportActions();
  const rows = useMemo(() => {
    const items = [...(query.data?.items ?? [])];
    if (f.sort === "points") items.sort((a, b) => b.points - a.points);
    if (f.sort === "name") items.sort((a, b) => a.name.localeCompare(b.name));
    return items;
  }, [query.data, f.sort]);

  const update = (a: PointAction, p: Partial<PointActionInput>, message: string) =>
    patch.mutate({ id: a.id, patch: p }, { onSuccess: () => push({ tone: "success", title: message }), onError: (e) => push({ tone: "error", title: "Couldn't save the change", description: errorMessage(e) }) });

  const columns: DataTableColumn<PointAction>[] = [
    { id: "select", headerClassName: "w-10", header: <span className="sr-only">Select</span>, cell: (a) => <Checkbox aria-label={`Select ${a.name}`} /> },
    { id: "name", header: "Action", cell: (a) => <span className="whitespace-nowrap font-medium text-ink">{a.name}</span> },
    { id: "desc", header: "Description", cell: (a) => a.description },
    { id: "cat", header: "Category", cell: (a) => <CategoryTag category={a.category} /> },
    { id: "points", header: "Point", cell: (a) => <PointsInput label={`Points for ${a.name}`} value={a.points} onCommit={(n) => update(a, { points: n }, `${a.name}: ${n} pts`)} /> },
    { id: "freq", header: "Frequency", cell: (a) => <span className="whitespace-nowrap text-ink">{frequencyLabel(a)}</span> },
    {
      id: "status",
      header: "Status",
      cell: (a) => (
        <Switch
          aria-label={`${a.name} ${a.active ? "enabled" : "disabled"}`}
          checked={a.active}
          onChange={(e) => update(a, { active: e.target.checked }, `${a.name} ${e.target.checked ? "enabled" : "paused"}`)}
          className="h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6"
        />
      ),
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-12",
      cell: (a) => (
        <DropdownMenu
          label={`Actions for ${a.name}`}
          triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
          trigger={<MoreVertical className="size-4" />}
          items={[
            { id: "edit", label: "Edit action", onSelect: () => open({ kind: "action", action: a }) },
            { id: "delete", label: "Delete", tone: "danger", onSelect: () => setDeleting(a) },
          ]}
        />
      ),
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <h2 className="mr-auto flex items-center gap-3 text-xl font-medium">
          Point Actions
          {query.data && <span className="rounded-md bg-[#e2581c] px-2 py-0.5 text-sm font-medium text-white">{query.data.totalItems}</span>}
        </h2>
        <SearchInput aria-label="Search actions" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setF((x) => ({ ...x, page: 1 })); }} wrapperClassName="w-full sm:w-80" />
        <DropdownMenu
          label="Sort actions"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[f.sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as ActionFilters["sort"][]).map((s) => ({ id: s, label: SORT_LABEL[s], onSelect: () => setF((x) => ({ ...x, sort: s })) }))}
        />
        <button
          type="button"
          disabled={exportCsv.isPending}
          onClick={() =>
            exportCsv.mutate(undefined, {
              onSuccess: () => push({ tone: "success", title: "Point rules exported" }),
              onError: (e) => push({ tone: "error", title: "Couldn't export", description: errorMessage(e) }),
            })
          }
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page disabled:opacity-50"
        >
          <FileDown className="size-4" aria-hidden /> Export
        </button>
      </div>
      <DataTable columns={columns} rows={rows} getRowId={(a) => a.id} isLoading={query.isLoading} emptyState="No point actions yet." minWidth={900} />
      {query.data && query.data.totalItems > 0 && (
        <div className="border-t border-line px-5 py-4">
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
        open={Boolean(deleting)}
        title={`Delete “${deleting?.name}”?`}
        description="Members will stop earning points for this action. Points already awarded are kept. A rule a challenge counts can only be switched off."
        confirmLabel="Delete action"
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              push({ tone: "success", title: "Action deleted", description: deleting.name });
              setDeleting(null);
            },
            onError: (e) => {
              setDeleting(null);
              push({ tone: "error", title: "Couldn't delete it", description: errorMessage(e) });
            },
          })
        }
      />
    </Card>
  );
}
