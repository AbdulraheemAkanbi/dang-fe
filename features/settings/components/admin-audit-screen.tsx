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
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { AUDIT_AREAS, errorMessage, settingsService, type AuditEntry, type SettingsAdmin } from "@/services";
import { useAdminAudit, useAdmins } from "../hooks/use-settings";
import { AREA_LABEL, rangeFrom } from "../roles";
import type { AdminAuditFilters } from "../types";
import { AuditEntryDrawer, AuditTile, saveFile } from "./audit-shared";
import { auditWhen, dateLong, lastActive, RoleBadge } from "./shared";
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
  const [f, setF] = useState<Omit<AdminAuditFilters, "search">>({ area: "all", range: "all", page: 1, pageSize: 10 });
  const { data, isPending, isError, error } = useAdminAudit(id, { ...f, search: debounced });
  const me = useCurrentAdmin().data;
  const team = useAdmins("", "").data?.active;
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));

  if (isError)
    return (
      <div className="space-y-6">
        <Back />
        <Card className="p-10 text-center text-sm text-ink-muted">
          {(error as { status?: number } | null)?.status === 404
            ? "This admin doesn’t exist or was removed. Their entries are still in the full audit log."
            : errorMessage(error, "Couldn’t load this admin’s entries.")}
        </Card>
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

  const { stats, now, entries } = data;
  // The API may leave the admin out; fall back to the team list, then to who wrote the entries.
  const actor = entries.items[0]?.actor;
  const admin: SettingsAdmin = data.admin ??
    team?.find((a) => a.id === id) ?? { id, name: actor?.name ?? "This admin", email: actor?.email ?? "", avatarUrl: actor?.avatarUrl, role: actor?.role ?? "OTHER", lastActiveAt: null, addedBy: null };
  const isMe = admin.id === me?.id;
  const first = isMe ? "You" : (admin.name.split(" ")[0] ?? admin.name);
  const possessive = isMe ? "your" : `${first}’s`;
  const filtering = Boolean(debounced) || f.area !== "all" || f.range !== "all";

  const columns: DataTableColumn<AuditEntry>[] = [
    {
      id: "what",
      header: isMe ? "What you changed" : `What ${first} changed`,
      cell: (e) => (
        <button type="button" onClick={() => setOpen(e)} className="flex min-w-0 items-center gap-4 py-1 text-left">
          <AuditTile e={e} size="lg" />
          <span className="min-w-0">
            <span className={cn("block font-medium hover:underline", e.sensitive ? "text-danger" : "text-ink")}>{e.title}</span>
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
        <span className={cn("inline-flex whitespace-nowrap rounded-md px-2.5 py-1 text-[13px] font-medium", e.sensitive ? "bg-danger-soft text-danger" : "bg-surface-page text-ink-muted")}>
          {AREA_LABEL[e.area]}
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
    // The API only counts unmasks for the Owner.
    ...(admin.role === "SUPER_ADMIN" ? [[stats.unmasks, "Unmask events", stats.unmasks > 0] as [number, string, boolean]] : []),
  ];

  return (
    <div className="space-y-6">
      <Back />
      <div>
        <h1 className="font-heading text-[30px] font-medium">{isMe ? "Everything you have changed" : `Everything ${first} has changed`}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Everything done under {isMe ? "your" : `${possessive}`} name, in every area. Permanent and not editable.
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
                {[admin.email, admin.joinedAt && `joined ${dateLong(admin.joinedAt)}`, data.admin || team?.some((a) => a.id === id) ? `last active ${lastActive(admin.lastActiveAt, now).toLowerCase()}` : null]
                  .filter(Boolean)
                  .join(" · ")}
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
                const file = await settingsService.exportAuditLog({
                  adminId: admin.id,
                  q: debounced.trim() || undefined,
                  area: f.area === "all" ? undefined : f.area,
                  from: rangeFrom(f.range, Date.now()),
                });
                saveFile(file, `audit-${admin.name.toLowerCase().replace(/\W+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`);
                toast({ tone: "success", icon: Download, title: `${isMe ? "Your" : possessive[0]!.toUpperCase() + possessive.slice(1)} entries exported`, description: filtering ? "With your filters" : "Up to 10,000 entries" });
              } catch (e) {
                toast({ tone: "error", title: "Couldn’t export the entries", description: errorMessage(e) });
              } finally {
                setExporting(false);
              }
            }}
          >
            {isMe ? "Export your entries" : `Export ${possessive} entries`}
          </Button>
        </div>
        <dl className={cn("mt-7 grid grid-cols-2 gap-y-5", kpis.length === 4 ? "md:grid-cols-4" : "md:grid-cols-3")}>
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
            value={f.area}
            onChange={(area) => patch({ area })}
            trigger={f.area === "all" ? "Area" : AREA_LABEL[f.area]}
            searchPlaceholder="Search areas"
            className="w-auto min-w-[100px]"
            menuClassName="w-[230px]"
            align="end"
            options={[
              { value: "all", label: "Every area", count: f.area === "all" ? entries.total : undefined },
              ...AUDIT_AREAS.map((a, i) => ({ value: a, label: AREA_LABEL[a], count: entries.areaCounts[a], divider: i === 0 })),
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
          rows={entries.items}
          getRowId={(e) => e.id}
          minWidth={820}
          emptyState={filtering ? "None of these entries match." : `${isMe ? "You haven’t" : `${first} hasn’t`} changed anything yet.`}
        />
        {entries.total > 0 && (
          <div className="p-5">
            <TableFooter
              page={entries.page}
              totalPages={entries.totalPages}
              pageSize={entries.pageSize}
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
