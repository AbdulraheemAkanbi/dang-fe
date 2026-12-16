"use client";

import { Download, Eye, Lock, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { moderationService } from "@/services/moderation.service";
import { useLog, useLogEntry, useModerators } from "../hooks/use-moderation";
import type { LogActionGroup, LogEntry, LogFilters, LogRange } from "../types";
import { ACTION_STYLE, ActionTile, clock, dateTimeWat, ModeratorChip } from "./shared";
import { ACTION_TITLE, GROUP_LABEL } from "../data/labels";
import { saveFile } from "@/features/settings/components/audit-shared";

const GROUP_ICON: Record<LogActionGroup, Parameters<typeof ActionTile>[0]["action"]> = {
  warnings: "warn",
  suspensions: "suspend",
  bans: "ban",
  removed: "remove",
  dismissed: "dismiss",
  reviewed: "approve",
  crisis: "checkin",
  unmasks: "unmask",
};

const RANGE_LABEL: Record<LogRange, string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", quarter: "This quarter", all: "Everything" };

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
type NameOf = (id: string | null | undefined) => string;
const toCsv = (entries: LogEntry[], nameOf: NameOf) =>
  [
    "Entry,When (WAT),Action,Subject,Reason,Outcome,Moderator,Approved by,Case,Note",
    ...entries.map((e) =>
      [e.id, dateTimeWat(e.at), ACTION_TITLE[e.action], e.subject, e.reason, e.outcome, nameOf(e.moderatorId), nameOf(e.approvedById), e.ref ?? "", e.note ?? ""]
        .map(csvCell)
        .join(",")
    ),
  ].join("\n");

export function LogScreen() {
  const toast = useToastStore((s) => s.push);
  const mods = useModerators();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const params = useSearchParams();
  // Arriving from "Unmask and open the record" opens that entry straight away.
  const [openId, setOpenId] = useState<string | null>(params.get("entry"));
  // "Unmask and open the record" lands on the Unmasks filter when the API didn't say which entry.
  const [f, setF] = useState<Omit<LogFilters, "search">>({ group: params.get("group") === "unmasks" ? "unmasks" : "all", moderatorId: "", range: "all", page: 1, pageSize: 10 });
  const { data, isPending } = useLog({ ...f, search: debounced });
  const [exporting, setExporting] = useState(false);
  const now = data?.now ?? 0;
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));

  const exportLog = async () => {
    setExporting(true);
    try {
      const file = await moderationService.exportLog({ ...f, search: debounced });
      saveFile(file, `moderation-log-${new Date().toISOString().slice(0, 10)}.csv`);
      toast({ tone: "success", title: "Log exported", description: "Up to 5,000 entries matching your filters" });
    } catch {
      toast({ tone: "error", title: "Couldn’t export the log", description: "Please try again." });
    } finally {
      setExporting(false);
    }
  };

  const columns: DataTableColumn<LogEntry>[] = [
    {
      id: "what",
      header: "What happened",
      cell: (e) => (
        <button type="button" onClick={() => setOpenId(e.id)} className="group flex items-center gap-3 text-left">
          <ActionTile action={e.action} />
          <span className="min-w-0">
            <span className={cn("block font-medium group-hover:underline", ACTION_STYLE[e.action].danger ? "text-danger" : "text-ink")}>{ACTION_TITLE[e.action]}</span>
            <span className="block truncate text-xs text-ink-subtle">
              {e.subject} <span aria-hidden>·</span> {e.reason}
            </span>
          </span>
        </button>
      ),
    },
    { id: "outcome", header: "Outcome", cell: (e) => <span className="whitespace-nowrap">{e.outcome}</span> },
    { id: "mod", header: "Moderator", cell: (e) => <ModeratorChip id={e.moderatorId} /> },
    { id: "when", header: "When", cell: (e) => <span className="whitespace-nowrap">{clock(e.at, now)}</span> },
    {
      id: "open",
      header: <span className="sr-only">Open</span>,
      className: "w-12",
      cell: (e) => (
        <button type="button" onClick={() => setOpenId(e.id)} aria-label={`Open ${e.id}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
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
          Every entry here is permanent. Nobody, including the Owner, can edit or delete a line. Unmasking an anonymous post is always recorded in red.
        </p>
        <Button variant="outline" onClick={exportLog} loading={exporting}>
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
            label="Action"
            value={f.group}
            onChange={(group) => patch({ group })}
            trigger={f.group === "all" ? "Action" : GROUP_LABEL[f.group]}
            className="w-auto min-w-[110px]"
            menuClassName="w-[260px]"
            align="end"
            options={[
              { value: "all", label: "Every action" },
              ...(Object.keys(GROUP_LABEL) as LogActionGroup[]).map((g, i) => {
                const s = ACTION_STYLE[GROUP_ICON[g]];
                return {
                  value: g,
                  label: GROUP_LABEL[g],
                  count: data?.groupCounts[g],
                  divider: i === 0 || g === "unmasks",
                  icon: <s.Icon className={cn("size-4", g === "unmasks" ? "text-danger" : "text-ink-muted")} aria-hidden />,
                };
              }),
            ]}
          />
          <OptionPicker
            label="Moderator"
            value={f.moderatorId}
            onChange={(moderatorId) => patch({ moderatorId })}
            trigger={f.moderatorId ? (mods.find(f.moderatorId)?.short ?? "Moderator") : "Moderator"}
            className="w-auto min-w-[130px]"
            menuClassName="w-[280px]"
            align="end"
            searchPlaceholder="Search moderators"
            options={[
              { value: "", label: "Everyone", count: data?.moderatorCounts[""] },
              ...mods.list.map((m, i) => ({
                value: m.id,
                label: m.id === mods.meId ? `${m.name} (you)` : m.name,
                description: m.role,
                count: data?.moderatorCounts[m.id] ?? 0,
                divider: i === 0,
                icon: <Avatar name={m.name} src={m.avatarUrl} className="size-8" />,
              })),
            ]}
          />
          <OptionPicker
            label="Date range"
            value={f.range}
            onChange={(range) => patch({ range })}
            trigger={f.range === "all" ? "Date range" : RANGE_LABEL[f.range]}
            className="w-auto min-w-[130px]"
            menuClassName="w-[220px]"
            align="end"
            options={(["today", "7d", "30d", "quarter", "all"] as const).map((r) => ({ value: r, label: RANGE_LABEL[r] }))}
          />
        </div>

        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={data?.items ?? []}
            getRowId={(e) => e.id}
            isLoading={isPending}
            minWidth={900}
            emptyState="Nothing in the log matches these filters."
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

      <LogEntryDrawer id={openId} now={now} onClose={() => setOpenId(null)} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-line py-3 text-sm last:border-0">
      <span className="text-ink-subtle">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}

function LogEntryDrawer({ id, now, onClose }: { id: string | null; now: number; onClose: () => void }) {
  const { data: e, isPending } = useLogEntry(id);
  const mods = useModerators();
  const nameOf: NameOf = (who) => mods.find(who)?.name ?? "";
  const style = e ? ACTION_STYLE[e.action] : null;
  return (
    <Dialog open={id !== null} onClose={onClose} label="Log entry" placement="right" className="max-w-[520px]">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="text-lg font-medium">Log entry</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {isPending || !e || !style ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <div className="flex items-start gap-3">
              <ActionTile action={e.action} size="lg" />
              <div>
                <p className={cn("text-lg font-medium", style.danger ? "text-danger" : "text-ink")}>{ACTION_TITLE[e.action]}</p>
                <p className="text-xs text-ink-subtle">
                  {clock(e.at, now)} · entry {e.id}
                </p>
              </div>
            </div>
            <p className={cn("flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs", style.danger ? "bg-danger-soft text-danger" : "bg-surface-page text-ink-muted")}>
              <Lock className="size-3.5 shrink-0" aria-hidden />
              This record cannot be edited or deleted by anyone, including the Owner.
            </p>
            <section className="rounded-xl border border-line px-4 py-2">
              <h3 className="py-2 text-sm font-medium">The record</h3>
              {e.ref && <Row label={e.ref.startsWith("SIG") ? "Signal" : "Case"}>{e.ref}</Row>}
              {e.subject !== e.ref && <Row label="Subject">{e.subject}</Row>}
              <Row label="Moderator">{mods.find(e.moderatorId)?.name ?? "Unknown"}</Row>
              <Row label="Reason">{e.reason}</Row>
              <Row label="Outcome">{e.outcome}</Row>
              {e.approvedById && <Row label="Approved by">{mods.find(e.approvedById)?.name}</Row>}
              <Row label="When">{dateTimeWat(e.at)}</Row>
              {e.action === "unmask" && (
                <Row label="Member revealed">
                  <span className="font-normal text-ink-muted">Kept out of this panel on purpose</span>
                </Row>
              )}
            </section>
            <section className="rounded-xl border border-line px-4 py-3">
              <h3 className="text-sm font-medium">What they wrote at the time</h3>
              <p className="mt-3 text-sm leading-6 text-ink-muted">{e.note || "Nothing was written for this entry."}</p>
            </section>
          </>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button
          variant="outline"
          disabled={!e}
          leftIcon={<Download className="size-4" aria-hidden />}
          onClick={() => e && download(`${e.id}.csv`, toCsv([e], nameOf))}
        >
          Export this entry
        </Button>
        <Button variant="dark" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
