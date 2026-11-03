"use client";

import { Archive, Award, Building2, Clock, Eye, MessageCircle, MoreVertical, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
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
import { formatNumber } from "@/lib/format";
import { CITY_GROUPS, INDUSTRIES } from "../data/mock";
import { useBusinesses, useDirectoryStats } from "../hooks/use-directory";
import type { Business, BusinessFilters, BusinessScope } from "../types";
import { useBusinessActions } from "./business-dialogs";
import { BusinessCell, BusinessStatusBadge, dateShort } from "./shared";

const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;

export function industryOptions(counts: Record<string, number> | undefined, all = "Every industry") {
  return [
    { value: "", label: all, count: counts?.[""] },
    ...INDUSTRIES.filter((i) => counts?.[i]).map((i, n) => ({ value: i, label: i, count: counts?.[i], divider: n === 0 })),
  ];
}

export function BusinessesScreen() {
  const router = useRouter();
  const actions = useBusinessActions();
  const stats = useDirectoryStats();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<BusinessFilters, "search">>({ scope: "all", industry: "", city: "", page: 1, pageSize: 10 });
  const { data, isPending } = useBusinesses({ ...f, search: debounced });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const rows = data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const patch = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, page: 1, ...p }));
    setSelected(new Set());
  };
  const open = (b: Business) => router.push(`/directory/${b.id}`);

  const exportSelected = () => {
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = rows
      .filter((b) => selected.has(b.id))
      .map((b) => [b.name, b.owner.name, b.industry, b.city, b.services.join("; "), b.status, dateShort(b.addedAt), b.website, b.instagram, b.phone].map(cell).join(","));
    const url = URL.createObjectURL(new Blob([["Business,Owner,Industry,City,Services,Status,Added,Website,Instagram,Phone", ...lines].join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `directory-${lines.length}-businesses.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const menu = (b: Business): DropdownMenuItem[] => {
    const openItem = { id: "open", label: "Open the profile", icon: icon(Eye), onSelect: () => open(b) };
    const del = { id: "delete", label: "Delete permanently", tone: "danger" as const, divider: true, icon: icon(Trash2), onSelect: () => actions.start("delete", b) };
    if (b.status === "archived")
      return [openItem, { id: "restore", label: "Restore to the directory", divider: true, icon: icon(RotateCcw), onSelect: () => actions.restore(b) }, del];
    return [
      openItem,
      { id: "message", label: "Message the owner", icon: icon(MessageCircle), onSelect: () => actions.start("message", b) },
      b.status === "verified"
        ? { id: "untick", label: "Remove the tick", divider: true, icon: icon(Award), onSelect: () => actions.start("untick", b) }
        : { id: "verify", label: b.verification?.state === "pending" ? "Check and verify" : "Verify", divider: true, icon: icon(Award), onSelect: () => (b.verification ? router.push(`/directory/${b.id}?from=verification`) : actions.start("verify", b)) },
      { id: "archive", label: "Archive", icon: icon(Archive), onSelect: () => actions.start("archive", b) },
      del,
    ];
  };

  const columns: DataTableColumn<Business>[] = [
    {
      id: "select",
      headerClassName: "w-10",
      header: (
        <Checkbox
          aria-label="Select all businesses on this page"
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
      cell: (b) => (
        <Checkbox
          aria-label={`Select ${b.name}`}
          checked={selected.has(b.id)}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(b.id)) next.delete(b.id);
              else next.add(b.id);
              return next;
            })
          }
        />
      ),
    },
    {
      id: "business",
      header: "Business",
      cell: (b) => (
        <Link href={`/directory/${b.id}`} className="block max-w-[280px]">
          <BusinessCell b={b} />
        </Link>
      ),
    },
    { id: "industry", header: "Industry", cell: (b) => b.industry },
    { id: "city", header: "City", cell: (b) => <span className="whitespace-nowrap">{b.city}</span> },
    { id: "services", header: "Services", cell: (b) => <span className="text-ink-subtle">{b.services.join(", ")}</span> },
    { id: "added", header: "Added", cell: (b) => <span className="whitespace-nowrap">{dateShort(b.addedAt)}</span> },
    { id: "status", header: "Status", cell: (b) => <BusinessStatusBadge status={b.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (b) => (
        <span className="flex items-center gap-1">
          <Link href={`/directory/${b.id}`} aria-label={`Open ${b.name}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </Link>
          <DropdownMenu
            label={`Actions for ${b.name}`}
            width={230}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={menu(b)}
          />
        </span>
      ),
    },
  ];

  const s = stats.data;
  const cityOptions = [
    { value: "", label: "Everywhere", count: data?.cityCounts[""] },
    ...CITY_GROUPS.flatMap((g) =>
      g.cities.map((c, i) => ({ value: c, label: c, count: data?.cityCounts[c] ?? 0, divider: i === 0, heading: i === 0 ? g.group : undefined }))
    ),
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Businesses" loading={stats.isPending} value={String(s?.businesses ?? "")} icon={Building2} tone="brand" trend={{ changePercent: s?.businessesChange ?? 0, periodLabel: "vs last month" }} trendText={`+${s?.businessesChange ?? 0}`} />
        <StatCard label="Verified" loading={stats.isPending} value={String(s?.verified ?? "")} icon={Award} tone="success" trend={{ changePercent: s?.verifiedChange ?? 0, periodLabel: "vs last month" }} trendText={`+${s?.verifiedChange ?? 0}`} />
        <StatCard label="Waiting on you" loading={stats.isPending} value={String(s?.waiting ?? "")} icon={Clock} tone="pink" trend={{ changePercent: s?.waitingChange ?? 0, periodLabel: "vs last month" }} trendText={`+${s?.waitingChange ?? 0}`} />
        <StatCard label="Profile views this month" loading={stats.isPending} value={formatNumber(s?.views ?? 0)} icon={Eye} tone="warning" trend={{ changePercent: s?.viewsChange ?? 0, periodLabel: "vs last month" }} />
      </div>

      <Card className="p-5 sm:p-6">
        <FilterChips<BusinessScope>
          ariaLabel="Which businesses"
          value={f.scope}
          onChange={(scope) => patch({ scope })}
          options={[
            { value: "all", label: "All", count: data?.scopeCounts.all },
            { value: "verified", label: "Verified", count: data?.scopeCounts.verified },
            { value: "unverified", label: "Unverified", count: data?.scopeCounts.unverified },
            { value: "archived", label: "Archived", count: data?.scopeCounts.archived },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search businesses"
            placeholder="Search a business, an owner or a service"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Industry"
            value={f.industry}
            onChange={(industry) => patch({ industry })}
            trigger={f.industry || "Industry"}
            className="w-auto min-w-[120px]"
            menuClassName="w-[260px]"
            align="end"
            searchPlaceholder="Search industries"
            options={industryOptions(data?.industryCounts)}
          />
          <OptionPicker
            label="City"
            value={f.city}
            onChange={(city) => patch({ city })}
            trigger={f.city || "City"}
            className="w-auto min-w-[100px]"
            menuClassName="w-[260px]"
            align="end"
            searchPlaceholder="Search cities"
            options={cityOptions}
          />
        </div>

        {selected.size > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-brand-50 px-4 py-2.5 text-sm">
            <span className="font-medium text-brand-700">{selected.size} selected</span>
            <button type="button" onClick={exportSelected} className="font-medium text-brand-500 hover:underline">
              Export CSV
            </button>
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-muted hover:text-ink">
              Clear selection
            </button>
          </div>
        )}

        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={rows}
            getRowId={(b) => b.id}
            isLoading={isPending}
            minWidth={1040}
            emptyState={debounced || f.industry || f.city || f.scope !== "all" ? "No businesses match these filters." : "No business profiles yet."}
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
      {actions.dialogs}
    </div>
  );
}
