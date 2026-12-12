"use client";

import { Check, Download, Eye, Loader2, MoreVertical, Trash2, TriangleAlert, X } from "lucide-react";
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
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { cn } from "@/lib/cn";
import { zonedTimeToIso } from "@/lib/timezone";
import { errorMessage, type DataExport, type ErasureRequest, type ExportSection } from "@/services";
import { useToastStore } from "@/stores/toast-store";
import { useCompleteErasure, useErasurePreview, useErasureRequests, useExportEstimate, useExports, useMemberExport, useStartExport } from "../hooks/use-settings";
import { ImportCard } from "./import-card";
import { dateLong, LoadError, Segmented, SettingRow, SettingsCard, shortName } from "./shared";

const PARTS: ReadonlyArray<{ id: ExportSection; label: string; summary: string }> = [
  { id: "profiles", label: "Members", summary: "members" },
  { id: "posts", label: "Posts and replies", summary: "posts" },
  { id: "engagement", label: "Engagement", summary: "likes, RSVPs and attendance" },
  { id: "payments", label: "Payments", summary: "payments" },
];

type ExportRange = "all" | "year" | "12m" | "30d" | "custom";
const RANGES: ReadonlyArray<{ value: ExportRange; label: string }> = [
  { value: "all", label: "All time" },
  { value: "year", label: "This year" },
  { value: "12m", label: "Last 12 months" },
  { value: "30d", label: "Last 30 days" },
  { value: "custom", label: "Pick dates" },
];
const DAY = 86_400_000;
const TZ = "Africa/Lagos";
const monthDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: TZ });

/** From/to for the API. Computed on click, so render never reads the clock. */
function rangeDates(range: ExportRange, from: string, to: string): { from?: string; to?: string } {
  const now = Date.now();
  if (range === "custom") return { from: zonedTimeToIso(from, "00:00", TZ), to: zonedTimeToIso(to, "23:59", TZ) };
  if (range === "30d") return { from: new Date(now - 30 * DAY).toISOString() };
  if (range === "12m") return { from: new Date(now - 365 * DAY).toISOString() };
  if (range === "year") return { from: zonedTimeToIso(`${new Date(now).toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 4)}-01-01`, "00:00", TZ) };
  return {};
}

/** Shown when the API's preview has nothing to list. Payment records are a legal hold. */
const ERASES: Array<[string, string]> = [
  ["Profile and account", "Deleted"],
  ["Posts and replies", "Deleted"],
  ["Direct messages", "Deleted on both sides"],
  ["Business profile", "Deleted"],
  ["Payment records", "Kept 6 years, anonymised"],
  ["Anonymous posts", "Left up, identity never stored"],
];

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const fileSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "member";

function ExportStatus({ x, meId }: { x: DataExport; meId?: string }) {
  const by = x.requestedBy ? shortName(x.requestedBy, meId) : "someone";
  if (x.failed)
    return (
      <p className="text-sm text-danger">
        The export from {dateLong(x.createdAt)} failed{x.error ? `: ${x.error}` : "."} Nothing was sent; try again.
      </p>
    );
  if (!x.ready)
    return (
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Building the export {by === "You" ? "you" : by} started. It appears here when it is ready.
      </p>
    );
  return (
    <div className="space-y-1">
      <p className="text-sm text-ink-muted">
        Last export: {dateLong(x.completedAt ?? x.createdAt)} by {by}, {x.format.toUpperCase()}
      </p>
      {x.files.length > 0 && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {x.files.map((f) => (
            <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline">
              <Download className="size-3.5" aria-hidden /> {f.name}
            </a>
          ))}
          <span className="text-ink-subtle">Links work for 24 hours after it is ready.</span>
        </p>
      )}
    </div>
  );
}

function ExportCard() {
  const toast = useToastStore((s) => s.push);
  const me = useCurrentAdmin().data;
  const exports = useExports();
  const start = useStartExport();
  const [parts, setParts] = useState<Set<ExportSection>>(new Set(PARTS.map((p) => p.id)));
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [range, setRange] = useState<ExportRange>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [confirming, setConfirming] = useState(false);
  /** Dates for the estimate, worked out when the dialog opens (render never reads the clock). */
  const [dates, setDates] = useState<{ from?: string; to?: string }>({});

  const picked = PARTS.filter((p) => parts.has(p.id));
  const rangeLabel = range === "custom" ? (from && to ? `${dateLong(from)} to ${dateLong(to)}` : "Pick dates") : (RANGES.find((r) => r.value === range)?.label ?? "");
  const customOk = range !== "custom" || Boolean(from && to && from <= to);
  const latest = exports.data?.[0];
  const estimate = useExportEstimate({ sections: picked.map((p) => p.id), ...dates }, confirming);

  return (
    <SettingsCard title="Export everything" description="Members, posts and replies, engagement and payment history. Yours to take at any time, no ticket and nobody to ask.">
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
      <SettingRow label="Range" hint="Records created in this window">
        <div className="w-full space-y-2 sm:w-[300px]">
          <OptionPicker label="Range" value={range} onChange={setRange} menuClassName="w-[240px]" align="end" options={RANGES.map((r) => ({ value: r.value, label: r.label, divider: r.value === "custom" }))} />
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
        <div className="min-w-0 flex-1">
          {exports.isPending ? (
            <Skeleton className="h-5 w-64" />
          ) : latest ? (
            <ExportStatus x={latest} meId={me?.id} />
          ) : (
            <p className="text-sm text-ink-muted">{exports.error ? errorMessage(exports.error, "Couldn’t load recent exports.") : "Nobody has exported yet"}</p>
          )}
          <p className="text-xs text-ink-subtle">Exports are listed in the audit log with who ran them.</p>
        </div>
        <Button variant="dark" size="lg" disabled={picked.length === 0 || !customOk} leftIcon={<Download className="size-4" aria-hidden />} onClick={() => {
            setDates(rangeDates(range, from, to));
            setConfirming(true);
          }}>
          Export now
        </Button>
      </div>

      <DecisionDialog
        open={confirming}
        icon={<Download className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={picked.length === 4 ? "Export everything?" : "Export this data?"}
        description="This builds the files in the background. Download links appear here when they are ready and work for 24 hours."
        confirmLabel="Build the export"
        loading={start.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          start.mutate(
            { sections: picked.map((p) => p.id), format, ...rangeDates(range, from, to) },
            {
              onSuccess: () => {
                setConfirming(false);
                toast({ tone: "info", icon: Download, title: "Export started", description: "The download links show up on this page when it is ready" });
              },
              onError: (e) => toast({ tone: "error", title: "Export failed", description: errorMessage(e, "Nothing was started. Please try again.") }),
            }
          )
        }
      >
        <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
          {[
            ["Includes", picked.map((p) => p.summary).join(", ").replace(/^./, (c) => c.toUpperCase())],
            ["Format", format.toUpperCase()],
            ["Range", rangeLabel],
            ...(estimate.data
              ? [
                  ["Members", estimate.data.members.toLocaleString("en-NG")],
                  ["Rows", picked.map((p) => `${(estimate.data.rows[p.id] ?? 0).toLocaleString("en-NG")} ${p.summary.split(",")[0]}`).join(", ")],
                  ...(estimate.data.sizeLabel ? [["Size", estimate.data.sizeLabel]] : []),
                ]
              : [["Size", estimate.isPending ? "Working it out…" : "Unknown"]]),
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="text-right font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </DecisionDialog>
    </SettingsCard>
  );
}

function Breakdown({ id }: { id: string | null }) {
  const preview = useErasurePreview(id);
  if (preview.isPending && id) return <Skeleton className="h-40 rounded-lg" />;
  const rows = preview.data && preview.data.length > 0 ? preview.data : ERASES;
  return (
    <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-ink-muted">{k}</dt>
          <dd className="text-right font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function StatusBadge({ d }: { d: ErasureRequest }) {
  if (d.status === "COMPLETED") return <Badge tone="success">Done</Badge>;
  if (d.status === "CANCELLED") return <Badge className="border-0 bg-surface-page text-ink-muted">Cancelled</Badge>;
  return d.overdue ? <Badge tone="danger">Overdue</Badge> : <Badge tone="warning">Waiting on you</Badge>;
}

function DeletionRequestsCard() {
  const toast = useToastStore((s) => s.push);
  const { data, error, isPending } = useErasureRequests();
  const erase = useCompleteErasure();
  const memberExport = useMemberExport();
  const [viewing, setViewing] = useState<ErasureRequest | null>(null);
  const [erasing, setErasing] = useState<ErasureRequest | null>(null);
  const [typed, setTyped] = useState("");

  const exportMember = (d: ErasureRequest) => {
    if (!d.userId) return;
    memberExport.mutate(d.userId, {
      onSuccess: (json) => {
        download(`${fileSlug(d.name)}-data.json`, new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }));
        toast({ tone: "success", icon: Download, title: "Her data is downloaded", description: "Send it to her before you erase anything" });
      },
      onError: (e) => toast({ tone: "error", title: "Couldn’t export her data", description: errorMessage(e) }),
    });
  };

  const columns: DataTableColumn<ErasureRequest>[] = [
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
    { id: "asked", header: "Asked", cell: (d) => dateLong(d.requestedAt) },
    { id: "due", header: "Due", cell: (d) => <span className={cn(d.status === "PENDING" && "font-medium", d.overdue ? "text-danger" : "text-ink")}>{dateLong(d.dueAt)}</span> },
    { id: "status", header: "Status", cell: (d) => <StatusBadge d={d} /> },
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
              { id: "export", label: "Export her data first", icon: <Download className="size-4" aria-hidden />, disabled: d.status !== "PENDING" || !d.userId, onSelect: () => exportMember(d) },
              {
                id: "erase",
                label: "Complete the erasure",
                tone: "danger",
                divider: true,
                disabled: d.status !== "PENDING",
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

  return (
    <SettingsCard
      title="Deletion requests"
      description={
        <>
          A member asking to be erased. GDPR gives you one month from the day they ask. NDPR applies too, so the policy date is whichever is sooner.
          {data && data.overdue > 0 && <span className="ml-1 font-medium text-danger">{data.overdue} overdue.</span>}
        </>
      }
    >
      <div className="p-4">
        {error && !data ? (
          <LoadError error={error} what="the deletion requests" />
        ) : (
          <DataTable columns={columns} rows={data?.rows ?? []} getRowId={(d) => d.id} isLoading={isPending} minWidth={720} emptyState="Nobody has asked to be erased." />
        )}
      </div>

      <Dialog open={viewing !== null} onClose={() => setViewing(null)} label="What will go" placement="center" className="w-full max-w-[480px]">
        <div className="relative p-6">
          <button type="button" onClick={() => setViewing(null)} aria-label="Close" className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5">
            <X className="size-4" aria-hidden />
          </button>
          <h2 className="font-heading text-xl font-medium">What goes when {viewing?.name} is erased</h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            {viewing?.status === "COMPLETED"
              ? `Erased on ${dateLong(viewing.completedAt ?? viewing.requestedAt)}.`
              : viewing
                ? `She asked on ${monthDay(viewing.requestedAt)}. Due by ${monthDay(viewing.dueAt)}.`
                : ""}
          </p>
          <div className="mt-4">{viewing && <Breakdown id={viewing.status === "PENDING" ? viewing.id : null} />}</div>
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
        description={erasing ? `She asked on ${monthDay(erasing.requestedAt)}. You have until ${monthDay(erasing.dueAt)}, which is one month.` : ""}
        confirmLabel="Erase her data"
        confirmVariant="danger"
        confirmDisabled={typed.trim() !== "ERASE"}
        loading={erase.isPending}
        onCancel={() => setErasing(null)}
        onConfirm={() =>
          erasing &&
          erase.mutate(erasing.id, {
            onSuccess: () => {
              toast({ tone: "error", icon: Trash2, title: "Erasure complete", description: `${erasing.name} · written to the audit log` });
              setErasing(null);
            },
            onError: (e) => toast({ tone: "error", title: "Couldn’t erase", description: errorMessage(e) }),
          })
        }
      >
        <div role="alert" className="flex gap-3 rounded-lg border border-danger/20 bg-danger-soft p-3.5 text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-medium">There is no undo and no backup to pull her out of.</p>
            <p className="mt-0.5 text-xs leading-5">Everything below goes now. Payment records stay for six years, anonymised, because the law requires it.</p>
          </div>
        </div>
        {erasing && <Breakdown id={erasing.id} />}
        <div>
          <FieldLabel htmlFor="erase-confirm">Type ERASE to confirm</FieldLabel>
          <Input id="erase-confirm" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
      </DecisionDialog>
    </SettingsCard>
  );
}

export function DataTab() {
  return (
    <div className="space-y-6">
      <ExportCard />
      <DeletionRequestsCard />
      <ImportCard />
    </div>
  );
}
