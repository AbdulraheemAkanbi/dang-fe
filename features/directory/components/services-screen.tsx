"use client";

import { Check, Combine, Eye, EyeOff, Folder, MoreVertical, Pencil, RotateCcw, Sparkles, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FilterChips } from "@/components/ui/filter-chips";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useBusinessesUsing, useServices } from "../hooks/use-directory";
import type { Service, ServiceFilters } from "../types";
import { useServiceActions } from "./service-dialogs";
import { BusinessCell, ServiceStatusBadge, ServiceTile, useFilterOptions } from "./shared";

const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;

export function ServicesScreen() {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<ServiceFilters, "search">>({ scope: "official", category: "", page: 1, pageSize: 10 });
  const { data, isPending } = useServices({ ...f, search: debounced });
  const [selected, setSelected] = useState<Map<string, Service>>(new Map());
  const [viewing, setViewing] = useState<Service | null>(null);
  const actions = useServiceActions({ onMerged: () => setSelected(new Map()) });
  const pickers = useFilterOptions();
  const rows = data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const suggested = f.scope === "suggested";
  const patch = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, page: 1, ...p }));
    setSelected(new Map());
  };
  const toggle = (s: Service) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(s.id)) next.delete(s.id);
      else next.set(s.id, s);
      return next;
    });

  const menu = (s: Service): DropdownMenuItem[] =>
    s.status === "retired"
      ? [
          { id: "unretire", label: "Bring it back", icon: icon(RotateCcw), onSelect: () => actions.unretire(s) },
          { id: "delete", label: "Delete", tone: "danger", divider: true, icon: icon(Trash2), onSelect: () => actions.start("delete", [s]) },
        ]
      : s.status === "suggested"
      ? [
          { id: "official", label: "Make it official", icon: icon(Check), onSelect: () => actions.start("official", [s]) },
          { id: "into", label: "Merge into an official one", icon: icon(Combine), onSelect: () => actions.start("mergeInto", [s]) },
          { id: "rename", label: "Rename first", icon: icon(Pencil), onSelect: () => actions.start("rename", [s]) },
          { id: "reject", label: "Reject it", tone: "danger", divider: true, icon: icon(Trash2), onSelect: () => actions.start("reject", [s]) },
        ]
      : [
          { id: "rename", label: "Rename", icon: icon(Pencil), onSelect: () => actions.start("rename", [s]) },
          { id: "move", label: "Move to another category", icon: icon(Folder), onSelect: () => actions.start("move", [s]) },
          { id: "into", label: "Merge into another service", icon: icon(Combine), onSelect: () => actions.start("mergeInto", [s]) },
          { id: "retire", label: "Retire it", divider: true, icon: icon(EyeOff), onSelect: () => actions.start("retire", [s]) },
          { id: "delete", label: "Delete", tone: "danger", icon: icon(Trash2), onSelect: () => actions.start("delete", [s]) },
        ];

  const columns: DataTableColumn<Service>[] = [
    {
      id: "select",
      headerClassName: "w-10",
      header: (
        <Checkbox
          aria-label="Select all services on this page"
          checked={allOnPage}
          onChange={() =>
            setSelected((prev) => {
              const next = new Map(prev);
              rows.forEach((r) => (allOnPage ? next.delete(r.id) : next.set(r.id, r)));
              return next;
            })
          }
        />
      ),
      cell: (s) => <Checkbox aria-label={`Select ${s.name}`} checked={selected.has(s.id)} onChange={() => toggle(s)} />,
    },
    {
      id: "service",
      header: "Service",
      cell: (s) => (
        <button type="button" onClick={() => setViewing(s)} className="flex items-center gap-3 text-left">
          <ServiceTile status={s.status} />
          <span className="font-medium text-ink hover:text-brand-500">{s.name}</span>
        </button>
      ),
    },
    { id: "category", header: "Category", cell: (s) => s.category },
    {
      id: "uses",
      header: "Businesses using it",
      cell: (s) => (
        <span className="whitespace-nowrap">
          <span className="font-medium text-ink">{s.uses}</span> <span className="text-xs text-ink-subtle">{s.uses === 1 ? "business" : "businesses"}</span>
        </span>
      ),
    },
    { id: "status", header: "Status", cell: (s) => <ServiceStatusBadge status={s.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (s) => (
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => setViewing(s)} aria-label={`See businesses using ${s.name}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </button>
          <DropdownMenu
            label={`Actions for ${s.name}`}
            width={250}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={menu(s)}
          />
        </span>
      ),
    },
  ];

  const picked = [...selected.values()];

  return (
    <div className="space-y-6">
      {suggested && (
        <div className="flex gap-3 rounded-xl border border-[#f3d9a8] bg-warning-soft p-4 text-sm text-[#9a6b12]">
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            These are services members typed in themselves because the list did not have what they do. Some are the same thing spelled different ways. Merge them into one official service so search and
            matching keep working.
          </p>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="p-5 sm:p-6">
          <FilterChips<ServiceFilters["scope"]>
            ariaLabel="Which services"
            value={f.scope}
            onChange={(scope) => patch({ scope, category: "" })}
            options={[
              { value: "official", label: "Official", count: data?.scopeCounts.official },
              { value: "suggested", label: "Suggested by members", count: data?.scopeCounts.suggested },
              { value: "retired", label: "Retired", count: data?.scopeCounts.retired },
            ]}
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SearchInput
              aria-label="Search services"
              placeholder="Search services"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setF((x) => ({ ...x, page: 1 }));
              }}
              wrapperClassName="w-full sm:w-auto sm:flex-1"
              className="h-11"
            />
            <OptionPicker
              label="Category"
              value={f.category}
              onChange={(category) => patch({ category })}
              trigger={f.category || "Category"}
              className="w-auto min-w-[120px]"
              menuClassName="w-[240px]"
              align="end"
              searchPlaceholder="Search categories"
              options={[
                { value: "", label: "Every category" },
                ...pickers.categoryCounts.map((c, i) => ({ value: c.value, label: c.value, count: c.count, divider: i === 0 })),
              ]}
            />
          </div>

          <div className="mt-4">
            <DataTable
              columns={columns}
              rows={rows}
              getRowId={(s) => s.id}
              isLoading={isPending}
              minWidth={820}
              emptyState={
                debounced || f.category
                  ? "No services match."
                  : suggested
                    ? "No suggestions waiting. Members found everything they needed."
                    : f.scope === "retired"
                      ? "No retired services."
                      : "No official services yet."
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
        </div>

        {picked.length > 0 && (
          <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-ink px-5 py-3 text-sm text-white">
            <span className="font-medium">{picked.length} selected</span>
            <span aria-hidden className="h-4 w-px bg-white/20" />
            <span className="min-w-0 flex-1 truncate text-white/70">{picked.map((s) => s.name).join(", ")}</span>
            <button
              type="button"
              disabled={picked.length < 2}
              title={picked.length < 2 ? "Pick at least two to merge" : undefined}
              onClick={() => actions.start("merge", picked)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-3 font-medium text-ink hover:bg-white/90 disabled:opacity-50"
            >
              <Combine className="size-4" aria-hidden /> Merge into one
            </button>
            <button type="button" onClick={() => setSelected(new Map())} className="inline-flex items-center gap-1 text-white/80 hover:text-white">
              Clear <X className="size-4 sm:hidden" aria-hidden />
            </button>
          </div>
        )}
      </Card>

      <UsingDrawer service={viewing} onClose={() => setViewing(null)} />
      {actions.dialogs}
    </div>
  );
}

function UsingDrawer({ service, onClose }: { service: Service | null; onClose: () => void }) {
  // Prefer the businesses the services list sent; otherwise search the directory for the name.
  const sample = service?.businesses;
  const search = useBusinessesUsing(service && !sample ? service.name : null);
  const data = sample ?? search.data;
  const isPending = !sample && search.isPending;
  return (
    <Dialog open={service !== null} onClose={onClose} label="Businesses using this service" placement="right" className="max-w-[460px]">
      <div className="flex items-start justify-between border-b border-line px-6 py-4">
        <div>
          <h2 className="text-lg font-medium">{service?.name}</h2>
          <p className="text-xs text-ink-subtle">
            {service?.category} · {service?.uses} {service?.uses === 1 ? "business" : "businesses"} use it
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : data?.length ? (
          <ul className="divide-y divide-line">
            {data.map((b) => (
              <li key={b.id}>
                <Link href={`/directory/${b.id}`} className="block py-3 hover:bg-surface-page">
                  <BusinessCell b={b} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-sm text-ink-subtle">
            {service?.uses ? "Couldn’t find the businesses using it. Search for it under Businesses." : "No listed business uses it yet."}
          </p>
        )}
      </div>
    </Dialog>
  );
}
