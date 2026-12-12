"use client";

import { FileUp, Loader2, Upload, UserPlus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DecisionDialog } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { errorMessage, type DataImport, type ImportRowInput, type ImportSummary } from "@/services";
import { useToastStore } from "@/stores/toast-store";
import { useImportReport, useImports, usePreviewImport, useStartImport } from "../hooks/use-settings";
import { dateLong, SettingRow, SettingsCard, shortName } from "./shared";

/** Columns the API reads. `displayName` and `full name` count as name; `tier` as plan. */
const COLUMNS: Record<string, keyof ImportRowInput> = {
  email: "email",
  "e-mail": "email",
  name: "name",
  displayname: "name",
  "display name": "name",
  "full name": "name",
  handle: "handle",
  username: "handle",
  plan: "plan",
  tier: "plan",
  city: "city",
  country: "country",
  industry: "industry",
};
const MAX_ROWS = 5000;

/** A small CSV reader: quoted fields, escaped quotes, commas and newlines inside quotes. */
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      out.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) out.push([...row, cell]);
  return out.filter((r) => r.some((x) => x.trim()));
}

/** Header row → API rows. Returns an error message instead when the file can't be used. */
function toRows(text: string): { rows: ImportRowInput[] } | { error: string } {
  const [header, ...body] = parseCsv(text.replace(/^﻿/, ""));
  if (!header) return { error: "The file is empty." };
  const keys = header.map((h) => COLUMNS[h.trim().toLowerCase()]);
  if (!keys.includes("email")) return { error: "The first row needs column names, including email." };
  if (body.length === 0) return { error: "There are no members under the header row." };
  if (body.length > MAX_ROWS) return { error: `That is ${body.length.toLocaleString("en-NG")} rows. Split it into files of ${MAX_ROWS.toLocaleString("en-NG")} or fewer.` };
  const rows = body.map((cells) => {
    const r: ImportRowInput = {};
    keys.forEach((k, i) => {
      const v = cells[i]?.trim();
      if (k && v) r[k] = k === "handle" ? v.replace(/^@/, "") : v;
    });
    return r;
  });
  return { rows };
}

const STATUS: Record<DataImport["status"], { label: string; tone: "neutral" | "brand" | "success" | "danger" }> = {
  queued: { label: "Queued", tone: "neutral" },
  running: { label: "Importing", tone: "brand" },
  done: { label: "Done", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-NG")} ${n === 1 ? one : many}`;

function Counts({ s }: { s: ImportSummary }) {
  return (
    <dl className="grid grid-cols-3 gap-2 text-center">
      {[
        ["New members", s.created, "text-success"],
        ["Already here, skipped", s.skipped, "text-ink"],
        ["Can’t import", s.failed, s.failed ? "text-danger" : "text-ink"],
      ].map(([label, n, tone]) => (
        <div key={label as string} className="rounded-lg bg-surface-page px-3 py-3">
          <dd className={`text-xl font-medium ${tone as string}`}>{(n as number).toLocaleString("en-NG")}</dd>
          <dt className="mt-0.5 text-xs text-ink-muted">{label as string}</dt>
        </div>
      ))}
    </dl>
  );
}

/** Rows that were skipped or failed, with why. */
function Problems({ s }: { s: ImportSummary }) {
  const rows = s.rows.filter((r) => r.outcome !== "create" || r.message);
  if (!rows.length) return null;
  return (
    <div className="max-h-56 overflow-y-auto rounded-lg border border-line">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-white text-ink-subtle">
          <tr>
            <th className="px-3 py-2 font-medium">Row</th>
            <th className="px-3 py-2 font-medium">Email</th>
            <th className="px-3 py-2 font-medium">What happens</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 200).map((r) => (
            <tr key={`${r.row}-${r.email ?? ""}`} className="border-t border-line">
              <td className="px-3 py-2 text-ink-muted">{r.row}</td>
              <td className="px-3 py-2 text-ink">{r.email ?? "—"}</td>
              <td className={r.outcome === "error" ? "px-3 py-2 text-danger" : "px-3 py-2 text-ink-muted"}>
                {r.message ?? (r.outcome === "skip" ? "Already a member, skipped" : r.outcome === "error" ? "Can’t import this row" : "Imported")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 200 && <p className="border-t border-line px-3 py-2 text-xs text-ink-subtle">And {plural(rows.length - 200, "more row")}.</p>}
    </div>
  );
}

function ReportDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, isPending, error } = useImportReport(id);
  return (
    <Dialog open={id !== null} onClose={onClose} label="Import report" placement="right" className="max-w-[560px]">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="text-lg font-medium">Import report</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : error || !data ? (
          <p className="text-sm text-ink-muted">{errorMessage(error, "Couldn’t load this import.")}</p>
        ) : (
          <>
            <p className="text-sm text-ink-muted">
              {plural(data.total, "row")}, started {dateLong(data.createdAt)}
              {data.by ? ` by ${data.by.name}` : ""}. The row-by-row report is kept for 30 days.
            </p>
            <Counts s={data} />
            <Problems s={data} />
          </>
        )}
      </div>
    </Dialog>
  );
}

/** "Bringing people in": CSV → check with the API → import in the background. */
export function ImportCard() {
  const toast = useToastStore((s) => s.push);
  const imports = useImports();
  const preview = usePreviewImport();
  const start = useStartImport();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; rows: ImportRowInput[] } | null>(null);
  const [sendEmails, setSendEmails] = useState(true);
  const [reportId, setReportId] = useState<string | null>(null);
  const latest = imports.data?.slice(0, 3) ?? [];

  const check = (rows: ImportRowInput[], emails: boolean) => preview.mutate({ rows, sendEmails: emails });

  const pick = async (f: File | undefined) => {
    if (!f) return;
    const parsed = toRows(await f.text());
    if ("error" in parsed) return toast({ tone: "error", title: "Can’t use that file", description: parsed.error });
    setFile({ name: f.name, rows: parsed.rows });
    preview.reset();
    check(parsed.rows, sendEmails);
  };
  const close = () => {
    setFile(null);
    preview.reset();
  };
  const p = preview.data;

  return (
    <SettingsCard title="Bringing people in" description="Members already on the old list, moved over in one go. Anyone who is already a member is skipped.">
      <SettingRow label="Import members" hint="A CSV with a header row: email, name, and optionally handle, plan, city, country, industry">
        <Button variant="outline" leftIcon={<Upload className="size-4" aria-hidden />} onClick={() => fileRef.current?.click()}>
          Start an import
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void pick(f);
          }}
        />
      </SettingRow>
      {(imports.isPending || latest.length > 0) && (
        <div className="divide-y divide-line">
          {imports.isPending ? (
            <div className="px-5 py-4">
              <Skeleton className="h-5 w-72" />
            </div>
          ) : (
            latest.map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <Badge tone={STATUS[x.status].tone} className="gap-1">
                  {x.status === "running" && <Loader2 className="size-3 animate-spin" aria-hidden />}
                  {STATUS[x.status].label}
                </Badge>
                <span className="min-w-0 flex-1 text-ink-muted">
                  {dateLong(x.createdAt)}
                  {x.by ? ` · ${shortName(x.by)}` : ""} · {plural(x.created, "new member")}, {x.skipped.toLocaleString("en-NG")} skipped
                  {x.failed ? `, ${x.failed.toLocaleString("en-NG")} couldn’t be imported` : ""}
                </span>
                <button type="button" onClick={() => setReportId(x.id)} className="text-sm font-medium text-brand-500 hover:underline">
                  Report
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <DecisionDialog
        open={file !== null}
        icon={<UserPlus className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title="Import these members?"
        description={
          <>
            <FileUp className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
            {file?.name} · {plural(file?.rows.length ?? 0, "row")}. Checked by the server first; nothing is written until you import.
          </>
        }
        confirmLabel={p ? `Import ${plural(p.created, "member")}` : "Import"}
        confirmVariant="primary"
        confirmDisabled={!p || p.created === 0}
        loading={preview.isPending || start.isPending}
        onCancel={close}
        onConfirm={() =>
          file &&
          start.mutate(
            { rows: file.rows, sendEmails },
            {
              onSuccess: () => {
                close();
                toast({ tone: "info", icon: UserPlus, title: "Import started", description: "It runs in the background. The report shows up on this page." });
              },
              onError: (e) => toast({ tone: "error", title: "Import didn’t start", description: errorMessage(e, "Nothing was imported. Please try again.") }),
            }
          )
        }
      >
        {preview.isPending ? (
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Checking the rows…
          </div>
        ) : preview.error ? (
          <p className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{errorMessage(preview.error, "Couldn’t check the file.")}</p>
        ) : p ? (
          <>
            <Counts s={p} />
            <Problems s={p} />
          </>
        ) : null}
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
          <span>
            <span className="block text-sm font-medium text-ink">Email each new member a temporary password</span>
            <span className="block text-xs text-ink-subtle">Off: nobody learns the password, so they get in with “Forgot password”.</span>
          </span>
          <Switch
            checked={sendEmails}
            onChange={(e) => {
              setSendEmails(e.target.checked);
              if (file) check(file.rows, e.target.checked);
            }}
            aria-label="Email each new member a temporary password"
          />
        </label>
      </DecisionDialog>

      <ReportDialog id={reportId} onClose={() => setReportId(null)} />
    </SettingsCard>
  );
}
