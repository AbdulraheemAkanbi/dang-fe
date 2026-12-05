"use client";

import { ArrowLeft, Copy, Download, Eye, MoreVertical } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { settingsService } from "../api/settings.service";
import { ME_ID, SECTION_LABEL } from "../data/mock";
import { useAdminAudit } from "../hooks/use-settings";
import type { AdminAuditFilters, AuditEntry, AuditSection } from "../types";
import { AuditEntryDrawer, AuditTile, auditCsv, downloadCsv } from "./audit-shared";
import { auditWhen, dateLong, lastActive, RoleBadge } from "./shared";

const SECTIONS: AuditSection[] = ["general", "safety", "admins", "data", "directory"];
const RANGE_LABEL: Record<AdminAuditFilters["range"], string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", all: "All time" };
const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;

function Back() {
  return (
    <Link href="/settings/audit" className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-brand-500">
      <ArrowLeft className="size-4" aria-hidden /> Settings audit log
    </Link>
  );
}

/** "Everything Ifedayo has changed": one admin's own audit entries. */
export function AdminAuditScreen({ id }: { id: string }) {
  const toast = useToastStore((s) => s.push);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<AdminAuditFilters, "search">>({ section: "all", range: "all", page: 1, pageSize: 10 });
  const { data, isPending, isError } = useAdminAudit(id, { ...f, search: debounced });
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));

  if (isError)
    return (
      <div className="space-y-6">
        <Back />
        <Card className="p-10 text-center text-sm text-ink-muted">This admin doesn’t exist or was removed. Their entries are still in the full audit log.</Card>
      </div>
    );
  if (isPending || !data)
    return (
      <div className="space-y-6">
        <Back />
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-48 w-full rounded-card" />
        <Skeleton className="h-96 w-full rounded-card" />
      </div>
    );

  const { admin, stats, now } = data;
  const isMe = admin.id === ME_ID;
  const first = isMe ? "You" : (admin.name.split(" ")[0] ?? admin.name);
  const possessive = isMe ? "your" : `${first}’s`;
  const filtering = Boolean(debounced) || f.section !== "all" || f.range !== "all";

  const columns: DataTableColumn<AuditEntry>[] = [
    {
      id: "what",
      header: isMe ? "What you changed" : `What ${first} changed`,
      cell: (e) => (
        <button type="button" onClick={() => setOpen(e)} className="flex min-w-0 items-center gap-4 py-1 text-left">
          <AuditTile e={e} size="lg" />
          <span className="min-w-0">
            <span className={cn("block font-medium hover:underline", e.danger ? "text-danger" : "text-ink")}>{e.title}</span>
            <span className="mt-0.5 block max-w-[560px] truncate text-[13px] text-ink-subtle">{e.change}</span>
          </span>
        </button>
      ),
    },
    {
      id: "area",
      header: "Area",
      headerClassName: "w-[170px]",
      cell: (e) => (
        <span className={cn("inline-flex whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-medium", e.danger ? "bg-danger-soft text-danger" : "bg-surface-page text-ink-muted")}>
          {SECTION_LABEL[e.section]}
        </span>
      ),
    },
    { id: "when", header: "When", headerClassName: "w-[220px]", cell: (e) => <span className="whitespace-nowrap">{auditWhen(e.at, now)}</span> },
    {
      id: "menu",
      header: <span className="sr-only">Actions</span>,
      className: "w-12",
      cell: (e) => (
        <DropdownMenu
          label={`Actions for ${e.id}`}
          width={220}
          triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
          trigger={<MoreVertical className="size-4" aria-hidden />}
          items={[
            { id: "open", label: "View the entry", icon: icon(Eye), onSelect: () => setOpen(e) },
            {
              id: "copy",
              label: "Copy entry ID",
              icon: icon(Copy),
              onSelect: () => {
                void navigator.clipboard?.writeText(e.id);
                toast({ tone: "success", title: "Entry ID copied", description: e.id });
              },
            },
          ]}
        />
      ),
    },
  ];

  const kpis: Array<[number, string, boolean]> = [
    [stats.total, "Entries all time", false],
    [stats.last30, "In the last 30 days", false],
    [stats.sensitive, "Marked sensitive", false],
    [stats.unmasks, "Unmask events", stats.unmasks > 0],
  ];

  return (
    <div className="space-y-6">
      <Back />
      <div>
        <h1 className="font-heading text-[30px] font-medium">{isMe ? "Everything you have changed" : `Everything ${first} has changed`}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Every settings change, invite, export and deletion under {isMe ? "your" : `${possessive}`} name. Permanent and not editable.
        </p>
      </div>

      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-5">
            <Avatar name={admin.name} src={admin.avatarUrl} className="size-20 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-medium text-ink">{admin.name}</h2>
                <span className="uppercase tracking-wide">
                  <RoleBadge role={admin.role} />
                </span>
              </div>
              <p className="mt-1 text-sm text-ink-muted">
                {admin.email} · joined {dateLong(admin.joinedAt)} · last active {lastActive(admin.lastActiveAt, now).toLowerCase()}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            loading={exporting}
            leftIcon={<Download className="size-4" aria-hidden />}
            onClick={async () => {
              setExporting(true);
              try {
                const rows = await settingsService.allAdminAudit(admin.id, { ...f, search: debounced });
                downloadCsv(`audit-${admin.name.toLowerCase().replace(/\W+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`, auditCsv(rows));
                toast({ tone: "success", icon: Download, title: `${isMe ? "Your" : possessive[0]!.toUpperCase() + possessive.slice(1)} entries exported`, description: `${rows.length} ${rows.length === 1 ? "entry" : "entries"}${filtering ? ", with your filters" : ""}` });
              } finally {
                setExporting(false);
              }
            }}
          >
            {isMe ? "Export your entries" : `Export ${possessive} entries`}
          </Button>
        </div>
        <dl className="mt-7 grid grid-cols-2 gap-y-5 md:grid-cols-4">
          {kpis.map(([value, label, alarm], i) => (
            <div key={label} className={cn("md:pl-7", i > 0 && "md:border-l md:border-line", i === 0 && "md:pl-0")}>
              <dd className={cn("font-heading text-[28px] font-medium", alarm ? "text-danger" : "text-ink")}>{value}</dd>
              <dt className="mt-1 text-sm text-ink-subtle">{label}</dt>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-5">
          <SearchInput
            aria-label={`Search ${possessive} entries`}
            placeholder={`Search ${possessive} entries`}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Area"
            value={f.section}
            onChange={(section) => patch({ section })}
            trigger={f.section === "all" ? "Area" : SECTION_LABEL[f.section]}
            className="w-auto min-w-[100px]"
            menuClassName="w-[230px]"
            align="end"
            options={[
              { value: "all", label: "Every area", count: data.sectionCounts.all },
              ...SECTIONS.map((s, i) => ({ value: s, label: SECTION_LABEL[s], count: data.sectionCounts[s], divider: i === 0 })),
            ]}
          />
          <OptionPicker
            label="Date range"
            value={f.range}
            onChange={(range) => patch({ range })}
            trigger={f.range === "all" ? "Date range" : RANGE_LABEL[f.range]}
            className="w-auto min-w-[130px]"
            menuClassName="w-[200px]"
            align="end"
            options={(["today", "7d", "30d", "all"] as const).map((r) => ({ value: r, label: RANGE_LABEL[r] }))}
          />
        </div>
        <DataTable
          columns={columns}
          rows={data.items}
          getRowId={(e) => e.id}
          minWidth={820}
          emptyState={filtering ? "None of these entries match." : `${isMe ? "You haven’t" : `${first} hasn’t`} changed anything yet.`}
        />
        {data.totalItems > 0 && (
          <div className="p-5">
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

      <AuditEntryDrawer entry={open} now={now} onClose={() => setOpen(null)} />
    </div>
  );
}
