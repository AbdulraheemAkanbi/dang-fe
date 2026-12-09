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
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { AUDIT_AREAS, errorMessage, settingsService, type AuditEntry, type StaffPerson } from "@/services";
import { useAdmins, useAudit } from "../hooks/use-settings";
import { AREA_LABEL, rangeFrom, ROLE_NAME } from "../roles";
import type { AuditFilters } from "../types";
import { AREA_ICON, AuditEntryDrawer, AuditTile, saveFile } from "./audit-shared";
import { auditWhen, LoadError, shortName } from "./shared";

const RANGE_LABEL: Record<AuditFilters["range"], string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", all: "Everything" };

export function AuditTab() {
  const toast = useToastStore((s) => s.push);
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<AuditFilters, "search">>({ area: "all", whoId: params.get("who") ?? "", range: "all", page: 1, pageSize: 10 });
  const { data, isPending, error } = useAudit({ ...f, search: debounced });
  const me = useCurrentAdmin().data;
  const team = useAdmins("", "").data?.active ?? [];
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const now = data?.now ?? 0;
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));
  // Everyone on the team, plus anyone in the log who has since left it.
  const counts = new Map((data?.admins ?? []).map((a) => [a.id, a.count]));
  const people: Array<StaffPerson & { label: string }> = [
    ...team.map((a) => ({ ...a, label: a.id === me?.id ? "You" : a.role === "OTHER" ? "Staff" : ROLE_NAME[a.role] })),
    ...(data?.admins ?? []).filter((a) => !team.some((t) => t.id === a.id)).map((a) => ({ ...a, label: "Former admin" })),
  ];
  const whoName = (id: string) => people.find((p) => p.id === id);

  const columns: DataTableColumn<AuditEntry>[] = [
    {
      id: "what",
      header: "What changed",
      cell: (e) => (
        <button type="button" onClick={() => setOpen(e)} className="flex items-center gap-3 text-left">
          <AuditTile e={e} />
          <span className={cn("font-medium hover:underline", e.sensitive ? "text-danger" : "text-ink")}>{e.title}</span>
        </button>
      ),
    },
    { id: "change", header: "From and to", cell: (e) => <span className="block max-w-[320px] truncate">{e.change || "—"}</span> },
    { id: "area", header: "Area", cell: (e) => <span className="whitespace-nowrap text-ink-muted">{AREA_LABEL[e.area]}</span> },
    {
      id: "who",
      header: "Who",
      cell: (e) => {
        const p = e.actor;
        const short = p ? shortName(p, me?.id) : "";
        return p ? (
          <Link
            href={`/settings/audit/${p.id}`}
            title={`Everything ${short === "You" ? "you have" : `${short} has`} changed`}
            className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-brand-500 hover:underline"
          >
            <Avatar name={p.name} src={p.avatarUrl} className="size-7" /> {short}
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
        const p = e.actor;
        if (!p) return null;
        return (
          <Link
            href={`/settings/audit/${p.id}`}
            aria-label={`See everything ${p.id === me?.id ? "you have" : `${p.name} has`} changed`}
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
          Everything admins have done, across every area. Permanent: nobody can edit or delete an entry, including the Owner.
        </p>
        <Button
          variant="outline"
          loading={exporting}
          onClick={async () => {
            setExporting(true);
            try {
              const file = await settingsService.exportAuditLog({
                q: debounced.trim() || undefined,
                area: f.area === "all" ? undefined : f.area,
                adminId: f.whoId || undefined,
                from: rangeFrom(f.range, Date.now()),
              });
              saveFile(file, `audit-log-${new Date().toISOString().slice(0, 10)}.csv`);
              toast({ tone: "success", icon: Download, title: "Log exported", description: "Up to 10,000 entries, with your filters. The export is in the log too." });
            } catch (e) {
              toast({ tone: "error", title: "Couldn’t export the log", description: errorMessage(e) });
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
            searchPlaceholder="Search areas"
            className="w-auto min-w-[100px]"
            menuClassName="w-[250px]"
            align="end"
            options={[
              { value: "all", label: "Everything", count: f.area === "all" ? data?.total : undefined },
              ...AUDIT_AREAS.map((a, i) => {
                const Icon = AREA_ICON[a];
                return { value: a, label: AREA_LABEL[a], count: data?.areaCounts[a], divider: i === 0 || a === "MODERATION", icon: <Icon className="size-4 text-ink-muted" aria-hidden /> };
              }),
            ]}
          />
          <OptionPicker
            label="Who"
            value={f.whoId}
            onChange={(whoId) => patch({ whoId })}
            trigger={f.whoId ? (whoName(f.whoId) ? shortName(whoName(f.whoId)!, me?.id) : "Who") : "Who"}
            className="w-auto min-w-[90px]"
            menuClassName="w-[270px]"
            align="end"
            searchPlaceholder="Search admins"
            options={[
              { value: "", label: "Everyone", count: f.whoId ? undefined : data?.total },
              ...people.map((p, i) => ({ value: p.id, label: p.name, description: p.label, count: counts.get(p.id), divider: i === 0, icon: <Avatar name={p.name} src={p.avatarUrl} className="size-8" /> })),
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
          {error && !data ? (
            <LoadError error={error} what="the audit log" />
          ) : (
            <DataTable columns={columns} rows={data?.items ?? []} getRowId={(e) => e.id} isLoading={isPending} minWidth={960} emptyState="Nothing in the log matches." />
          )}
        </div>
        {data && data.total > 0 && (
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
