"use client";

import { Check, Download, Eye, MoreVertical, Trash2, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { memberStore } from "@/features/members/data/mock";
import { ImportMembersDialog } from "@/features/members/components/member-dialogs";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { settingsService } from "../api/settings.service";
import { person } from "../data/mock";
import { useCompleteErasure, useDataOverview, useExportEverything } from "../hooks/use-settings";
import type { DeletionRequest, ExportPart, ExportRange } from "../types";
import { dateLong, Segmented, SettingRow, SettingsCard } from "./shared";

const PARTS: ReadonlyArray<{ id: ExportPart; label: string; summary: string; mb: number }> = [
  { id: "profiles", label: "Profiles", summary: "profiles", mb: 6 },
  { id: "posts", label: "Posts and replies", summary: "posts", mb: 22 },
  { id: "engagement", label: "Engagement", summary: "engagement", mb: 8 },
  { id: "payments", label: "Payments", summary: "payments", mb: 4 },
];
const RANGES: ReadonlyArray<{ value: ExportRange; label: string; share: number }> = [
  { value: "all", label: "All time", share: 1 },
  { value: "year", label: "This year", share: 0.7 },
  { value: "12m", label: "Last 12 months", share: 0.8 },
  { value: "30d", label: "Last 30 days", share: 0.08 },
  { value: "custom", label: "Pick dates", share: 0.3 },
];
const DAY = 86_400_000;
const dueOf = (d: DeletionRequest) => new Date(new Date(d.askedAt).getTime() + 30 * DAY).toISOString();
const monthDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });

/** What erasing a member removes; payment records are a legal hold. */
const ERASES: Array<[string, string]> = [
  ["Profile and account", "Deleted"],
  ["Posts and replies", "Deleted"],
  ["Direct messages", "Deleted on both sides"],
  ["Business profile", "Deleted"],
  ["Payment records", "Kept 6 years, legal requirement"],
  ["Anonymous posts", "Left up, identity never stored"],
];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const csvCell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

export function DataTab() {
  const toast = useToastStore((s) => s.push);
  const { data } = useDataOverview();
  const exportAll = useExportEverything();
  const erase = useCompleteErasure();
  const [parts, setParts] = useState<Set<ExportPart>>(new Set(PARTS.map((p) => p.id)));
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [range, setRange] = useState<ExportRange>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [viewing, setViewing] = useState<DeletionRequest | null>(null);
  const [erasing, setErasing] = useState<DeletionRequest | null>(null);
  const [typed, setTyped] = useState("");
  const [importing, setImporting] = useState(false);

  if (!data)
    return (
      <div className="space-y-6">
        <Skeleton className="h-72 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    );

  const picked = PARTS.filter((p) => parts.has(p.id));
  const rangeLabel = range === "custom" ? (from && to ? `${dateLong(from)} to ${dateLong(to)}` : "Pick dates") : (RANGES.find((r) => r.value === range)?.label ?? "");
  const customOk = range !== "custom" || (from && to && from <= to);
  const size = Math.max(1, Math.round(picked.reduce((n, p) => n + p.mb, 0) * (RANGES.find((r) => r.value === range)?.share ?? 1)));
  const lastBy = person(data.lastExport?.byId);

  const exportMember = (d: DeletionRequest) => {
    const m = memberStore.find((x) => x.name === d.name || x.email === d.email);
    download(
      `${d.name.toLowerCase().replace(/\s+/g, "-")}-data.json`,
      JSON.stringify({ name: d.name, email: d.email, askedForErasure: d.askedAt, profile: m ?? null, exportedAt: new Date().toISOString() }, null, 2),
      "application/json"
    );
    void settingsService.recordMemberExport(d.name);
    toast({ tone: "success", icon: Download, title: "Her data is downloaded", description: "Send it to her before you erase anything" });
  };

  const columns: DataTableColumn<DeletionRequest>[] = [
    {
      id: "member",
      header: "Member",
      cell: (d) => (
        <span className="flex items-center gap-3">
          <Avatar name={d.name} src={d.avatarUrl} className="size-9" />
          <span>
            <span className="block font-medium text-ink">{d.name}</span>
            <span className="block text-xs text-ink-subtle">{d.email}</span>
          </span>
        </span>
      ),
    },
    { id: "asked", header: "Asked", cell: (d) => dateLong(d.askedAt) },
    { id: "due", header: "Due", cell: (d) => <span className={cn(d.status === "waiting" && "font-medium text-ink")}>{dateLong(dueOf(d))}</span> },
    {
      id: "status",
      header: "Status",
      cell: (d) => (d.status === "done" ? <Badge tone="success">Done</Badge> : <Badge tone="warning">Waiting on you</Badge>),
    },
    {
      id: "menu",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (d) => (
        <span className="flex items-center gap-1">
          <button type="button" aria-label={`See what goes for ${d.name}`} onClick={() => setViewing(d)} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </button>
          <DropdownMenu
            label={`Actions for ${d.name}`}
            width={230}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={[
              { id: "see", label: "See everything that will go", icon: <Eye className="size-4" aria-hidden />, onSelect: () => setViewing(d) },
              { id: "export", label: "Export her data first", icon: <Download className="size-4" aria-hidden />, disabled: d.status === "done", onSelect: () => exportMember(d) },
              {
                id: "erase",
                label: "Complete the erasure",
                tone: "danger",
                divider: true,
                disabled: d.status === "done",
                icon: <Trash2 className="size-4" aria-hidden />,
                onSelect: () => {
                  setTyped("");
                  setErasing(d);
                },
              },
            ]}
          />
        </span>
      ),
    },
  ];

  const breakdown = (
    <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
      {ERASES.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-ink-muted">{k}</dt>
          <dd className="text-right font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="space-y-6">
      <SettingsCard title="Export everything" description="Profiles, posts and replies, engagement and payment history. Yours to take at any time, no ticket and nobody to ask.">
        <SettingRow label="What to include" hint="All four are on by default">
          <div className="flex flex-wrap gap-2" role="group" aria-label="What to include">
            {PARTS.map((p) => {
              const on = parts.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setParts((prev) => {
                      const next = new Set(prev);
                      if (on) next.delete(p.id);
                      else next.add(p.id);
                      return next;
                    })
                  }
                  className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium", on ? "bg-brand-50 text-brand-500" : "border border-line text-ink-muted hover:bg-surface-page")}
                >
                  {on && <Check className="size-3.5" aria-hidden />} {p.label}
                </button>
              );
            })}
          </div>
        </SettingRow>
        <SettingRow label="Format" hint="Both open in anything">
          <Segmented label="Format" value={format} onChange={setFormat} options={[{ value: "csv", label: "CSV" }, { value: "json", label: "JSON" }]} />
        </SettingRow>
        <SettingRow label="Range" hint="Everything since the community opened">
          <div className="w-full space-y-2 sm:w-[300px]">
            <OptionPicker
              label="Range"
              value={range}
              onChange={setRange}
              menuClassName="w-[240px]"
              align="end"
              options={RANGES.map((r) => ({ value: r.value, label: r.label, divider: r.value === "custom" }))}
            />
            {range === "custom" && (
              <div className="flex items-center gap-2">
                <Input aria-label="From" type="date" className="h-10" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
                <span className="text-xs text-ink-subtle">to</span>
                <Input aria-label="To" type="date" className="h-10" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
              </div>
            )}
          </div>
        </SettingRow>
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm text-ink-muted">
              {data.lastExport ? `Last export: ${dateLong(data.lastExport.at)} by ${lastBy?.short ?? "someone"}, ${data.lastExport.members.toLocaleString("en-NG")} members` : "Nobody has exported yet"}
            </p>
            <p className="text-xs text-ink-subtle">Exports are listed in the audit log with who ran them.</p>
          </div>
          <Button variant="dark" size="lg" disabled={picked.length === 0 || !customOk} leftIcon={<Download className="size-4" aria-hidden />} onClick={() => setConfirming(true)}>
            Export now
          </Button>
        </div>
      </SettingsCard>

      <SettingsCard title="Deletion requests" description="A member asking to be erased. GDPR gives you one month from the day they ask. NDPR applies too, so the policy date is whichever is sooner.">
        <div className="p-4">
          <DataTable columns={columns} rows={data.deletions} getRowId={(d) => d.id} minWidth={720} emptyState="Nobody has asked to be erased." />
        </div>
      </SettingsCard>

      <SettingsCard title="Bringing people in" description="Members already on the old list, moved over in one go.">
        <SettingRow label="Import members" hint="A CSV of emails and profiles. Duplicates are matched on email">
          <Button variant="outline" onClick={() => setImporting(true)}>
            Start an import
          </Button>
        </SettingRow>
      </SettingsCard>

      <DecisionDialog
        open={confirming}
        icon={<Download className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={picked.length === 4 ? "Export everything?" : "Export this data?"}
        description="This builds one file and emails you a link that works for 24 hours. Nobody at the platform touches it and you do not need to ask anyone."
        confirmLabel="Build the export"
        loading={exportAll.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          exportAll.mutate(
            { parts: [...parts], format, range, rangeLabel },
            {
              onSuccess: () => {
                setConfirming(false);
                // The real export is emailed; in mock mode hand over the members file directly.
                const rows = memberStore.map((m) => ({ name: m.name, email: m.email, plan: m.plan, status: m.status, joined: m.joinedAt.slice(0, 10) }));
                if (format === "csv") download("dang-export.csv", ["name,email,plan,status,joined", ...rows.map((r) => Object.values(r).map(csvCell).join(","))].join("\n"), "text/csv;charset=utf-8");
                else download("dang-export.json", JSON.stringify(rows, null, 2), "application/json");
                toast({ tone: "info", icon: Download, title: "Export ready", description: "Link emailed to you, good for 24 hours" });
              },
              onError: () => toast({ tone: "error", title: "Export failed", description: "Nothing was sent. Please try again." }),
            }
          )
        }
      >
        <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
          {[
            ["Members", data.members.toLocaleString("en-NG")],
            ["Includes", picked.map((p) => p.summary).join(", ").replace(/^./, (c) => c.toUpperCase())],
            ["Format", format.toUpperCase()],
            ["Range", rangeLabel],
            ["Rough size", `About ${size} MB`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="text-right font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </DecisionDialog>

      <Dialog open={viewing !== null} onClose={() => setViewing(null)} label="What will go" placement="center" className="w-full max-w-[480px]">
        <div className="relative p-6">
          <button type="button" onClick={() => setViewing(null)} aria-label="Close" className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5">
            <X className="size-4" aria-hidden />
          </button>
          <h2 className="font-heading text-xl font-medium">What goes when {viewing?.name} is erased</h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            {viewing?.status === "done" ? `Erased on ${dateLong(viewing.completedAt ?? viewing.askedAt)}.` : `She asked on ${viewing ? monthDay(viewing.askedAt) : ""}. Due by ${viewing ? monthDay(dueOf(viewing)) : ""}.`}
          </p>
          <div className="mt-4">{breakdown}</div>
          <div className="mt-6 flex justify-end">
            <Button variant="dark" size="lg" onClick={() => setViewing(null)}>
              Close
            </Button>
          </div>
        </div>
      </Dialog>

      <DecisionDialog
        open={erasing !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Erase ${erasing?.name ?? ""} permanently?`}
        description={erasing ? `She asked on ${monthDay(erasing.askedAt)}. You have until ${monthDay(dueOf(erasing))}, which is one month.` : ""}
        confirmLabel="Erase her data"
        confirmVariant="danger"
        confirmDisabled={typed.trim().toUpperCase() !== "ERASE"}
        loading={erase.isPending}
        onCancel={() => setErasing(null)}
        onConfirm={() =>
          erasing &&
          erase.mutate(erasing.id, {
            onSuccess: () => {
              toast({ tone: "error", icon: Trash2, title: "Erasure complete", description: `${erasing.name} · written to the audit log` });
              setErasing(null);
            },
            onError: (e) => toast({ tone: "error", title: "Couldn’t erase", description: e instanceof Error ? e.message : "Please try again." }),
          })
        }
      >
        <div role="alert" className="flex gap-3 rounded-lg border border-danger/20 bg-danger-soft p-3.5 text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-medium">There is no undo and no backup to pull her out of.</p>
            <p className="mt-0.5 text-xs leading-5">
              Profile, posts, replies, messages and business profile all go. Payment records stay for six years because the law requires it. Anonymous posts stay up, because the identity was never stored with them.
            </p>
          </div>
        </div>
        {breakdown}
        <div>
          <FieldLabel htmlFor="erase-confirm">Type ERASE to confirm</FieldLabel>
          <Input id="erase-confirm" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
      </DecisionDialog>

      <ImportMembersDialog open={importing} onClose={() => setImporting(false)} />
    </div>
  );
}
