"use client";

import { Award, Building2, Combine, Download, Eye, Lock, Palette, SlidersHorizontal, Trash2, User, X, type LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { settingsService } from "../api/settings.service";
import { adminStore, ME_ID, person, ROLE_LABEL } from "../data/mock";
import { useAudit } from "../hooks/use-settings";
import type { AuditArea, AuditEntry, AuditFilters, AuditIcon } from "../types";
import { auditWhen } from "./shared";

const ICON: Record<AuditIcon, LucideIcon> = {
  export: Download,
  settings: SlidersHorizontal,
  admin: User,
  delete: Trash2,
  role: Award,
  colour: Palette,
  merge: Combine,
  verify: Award,
  directory: Building2,
};
const AREA_LABEL: Record<AuditArea, string> = { settings: "Settings changes", admins: "Admin users", directory: "Directory", exports: "Exports", deletions: "Deletions" };
const AREA_ICON: Record<AuditArea, LucideIcon> = { settings: SlidersHorizontal, admins: User, directory: Building2, exports: Download, deletions: Trash2 };
const RANGE_LABEL: Record<AuditFilters["range"], string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", all: "Everything" };

function Tile({ e }: { e: AuditEntry }) {
  const Icon = ICON[e.icon];
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", e.danger ? "bg-danger-soft text-danger" : e.icon === "export" ? "bg-brand-50 text-brand-500" : "bg-surface-page text-ink-muted")}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const toCsv = (rows: AuditEntry[]) =>
  ["Entry,When,Area,What changed,From and to,Who", ...rows.map((e) => [e.id, e.at, AREA_LABEL[e.area], e.title, e.change, person(e.whoId)?.name ?? ""].map(cell).join(","))].join("\n");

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
          <Tile e={e} />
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
          <span className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-ink">
            <Avatar name={p.name} src={p.avatarUrl} className="size-7" /> {p.short}
          </span>
        ) : (
          <span className="text-ink-subtle">Removed admin</span>
        );
      },
    },
    { id: "when", header: "When", cell: (e) => <span className="whitespace-nowrap">{auditWhen(e.at, now)}</span> },
    {
      id: "open",
      header: <span className="sr-only">Open</span>,
      className: "w-12",
      cell: (e) => (
        <button type="button" onClick={() => setOpen(e)} aria-label={`Open ${e.title}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
          <Eye className="size-4" aria-hidden />
        </button>
      ),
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
              download(`audit-log-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows));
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

      <Dialog open={open !== null} onClose={() => setOpen(null)} label="Audit entry" placement="right" className="max-w-[480px]">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-lg font-medium">Audit entry</h2>
          <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {open && (
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="flex items-center gap-3">
              <Tile e={open} />
              <div>
                <p className={cn("text-lg font-medium", open.danger ? "text-danger" : "text-ink")}>{open.title}</p>
                <p className="text-xs text-ink-subtle">
                  {auditWhen(open.at, now)} · {open.id}
                </p>
              </div>
            </div>
            <p className={cn("flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs", open.danger ? "bg-danger-soft text-danger" : "bg-surface-page text-ink-muted")}>
              <Lock className="size-3.5 shrink-0" aria-hidden /> This record cannot be edited or deleted by anyone, including Ifedayo.
            </p>
            <dl className="rounded-xl border border-line px-4 py-1 text-sm">
              {[
                ["Area", AREA_LABEL[open.area]],
                ["From and to", open.change],
                ["Who", person(open.whoId)?.name ?? "Removed admin"],
                ["When", new Date(open.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) + " WAT"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b border-line py-3 last:border-0">
                  <dt className="text-ink-subtle">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            {open.detail && <p className="rounded-xl border border-line p-4 text-sm leading-6 text-ink-muted">{open.detail}</p>}
          </div>
        )}
        <div className="flex justify-end border-t border-line px-6 py-4">
          <Button variant="dark" onClick={() => setOpen(null)}>
            Close
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
