"use client";

import { ChevronRight, Download, Lock } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { settingsService } from "../api/settings.service";
import { adminStore, ME_ID, person, ROLE_LABEL } from "../data/mock";
import { useAudit } from "../hooks/use-settings";
import type { AuditEntry, AuditFilters } from "../types";
import { AREA_ICON, AREA_LABEL, AuditEntryDrawer, AuditTile, auditCsv, downloadCsv } from "./audit-shared";
import { auditWhen } from "./shared";

const RANGE_LABEL: Record<AuditFilters["range"], string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", all: "Everything" };

export function AuditTab() {
  const toast = useToastStore((s) => s.push);
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<AuditFilters, "search">>({ area: "all", whoId: params.get("who") ?? "", range: "all", page: 1, pageSize: 10 });
  const { data, isPending } = useAudit({ ...f, search: debounced });
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const now = data?.now ?? 0;
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));
  const people = [...adminStore.map((a) => ({ id: a.id, name: a.name, role: a.role === "owner" ? "Owner" : ROLE_LABEL[a.role], avatarUrl: a.avatarUrl })), { ...person(ME_ID)!, role: "You" }];

  const columns: DataTableColumn<AuditEntry>[] = [
    {
      id: "what",
      header: "What changed",
      cell: (e) => (
        <button type="button" onClick={() => setOpen(e)} className="flex items-center gap-3 text-left">
          <AuditTile e={e} />
          <span className={cn("font-medium hover:underline", e.danger ? "text-danger" : "text-ink")}>{e.title}</span>
        </button>
      ),
    },
    { id: "change", header: "From and to", cell: (e) => <span className="block max-w-[320px] truncate">{e.change}</span> },
    {
      id: "who",
      header: "Who",
      cell: (e) => {
        const p = person(e.whoId);
        return p ? (
          <Link
            href={`/settings/audit/${p.id}`}
            title={`Everything ${p.short === "You" ? "you have" : `${p.short} has`} changed`}
            className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-brand-500 hover:underline"
          >
            <Avatar name={p.name} src={p.avatarUrl} className="size-7" /> {p.short}
          </Link>
        ) : (
          <span className="text-ink-subtle">Removed admin</span>
        );
      },
    },
    { id: "when", header: "When", cell: (e) => <span className="whitespace-nowrap">{auditWhen(e.at, now)}</span> },
    {
      id: "all",
      header: <span className="sr-only">Everything by this admin</span>,
      className: "w-24",
      cell: (e) => {
        const p = person(e.whoId);
        if (!p) return null;
        return (
          <Link
            href={`/settings/audit/${p.id}`}
            aria-label={`See everything ${p.short === "You" ? "you have" : `${p.name} has`} changed`}
            className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand-500 hover:underline"
          >
            See all <ChevronRight className="size-4" aria-hidden />
          </Link>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center gap-3 px-5 py-4">
        <Lock className="size-4 shrink-0 text-ink-muted" aria-hidden />
        <p className="min-w-0 flex-1 text-sm text-ink-muted">
          Settings changes, admin invites, exports and completed deletions. Permanent, and separate from the moderation action log, which lives under Moderation.
        </p>
        <Button
          variant="outline"
          loading={exporting}
          onClick={async () => {
            setExporting(true);
            try {
              const rows = await settingsService.allAudit({ ...f, search: debounced });
              downloadCsv(`audit-log-${new Date().toISOString().slice(0, 10)}.csv`, auditCsv(rows));
              toast({ tone: "success", icon: Download, title: "Log exported", description: `${rows.length} entries` });
            } finally {
              setExporting(false);
            }
          }}
        >
          Export log
        </Button>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search the log"
            placeholder="Search the log"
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
            className="w-auto min-w-[100px]"
            menuClassName="w-[250px]"
            align="end"
            options={[
              { value: "all", label: "Everything", count: data?.areaCounts.all },
              ...(["settings", "admins", "directory", "exports", "deletions"] as const).map((a, i) => {
                const Icon = AREA_ICON[a];
                return { value: a, label: AREA_LABEL[a], count: data?.areaCounts[a], divider: i === 0 || a === "exports", icon: <Icon className="size-4 text-ink-muted" aria-hidden /> };
              }),
            ]}
          />
          <OptionPicker
            label="Who"
            value={f.whoId}
            onChange={(whoId) => patch({ whoId })}
            trigger={f.whoId ? (person(f.whoId)?.short ?? "Who") : "Who"}
            className="w-auto min-w-[90px]"
            menuClassName="w-[270px]"
            align="end"
            searchPlaceholder="Search admins"
            options={[
              { value: "", label: "Everyone", count: data?.whoCounts[""] },
              ...people.map((p, i) => ({ value: p.id, label: p.name, description: p.role, count: data?.whoCounts[p.id] ?? 0, divider: i === 0, icon: <Avatar name={p.name} src={p.avatarUrl} className="size-8" /> })),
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
        <div className="mt-4">
          <DataTable columns={columns} rows={data?.items ?? []} getRowId={(e) => e.id} isLoading={isPending} minWidth={860} emptyState="Nothing in the log matches." />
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

      <AuditEntryDrawer entry={open} now={now} onClose={() => setOpen(null)} />
    </div>
  );
}
