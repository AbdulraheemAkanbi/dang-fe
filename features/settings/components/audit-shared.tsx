"use client";

import {
  Award,
  Building2,
  Combine,
  Download,
  LifeBuoy,
  Lock,
  LockOpen,
  Palette,
  Pencil,
  Smartphone,
  SlidersHorizontal,
  Trash2,
  User,
  UserX,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { person, SECTION_LABEL } from "../data/mock";
import type { AuditArea, AuditEntry, AuditIcon } from "../types";
import { auditWhen } from "./shared";

export const AUDIT_ICON: Record<AuditIcon, LucideIcon> = {
  export: Download,
  settings: SlidersHorizontal,
  admin: User,
  delete: Trash2,
  role: Award,
  colour: Palette,
  merge: Combine,
  verify: Award,
  directory: Building2,
  unmask: LockOpen,
  crisis: LifeBuoy,
  phone: Smartphone,
  edit: Pencil,
  remove_admin: UserX,
};
export const AREA_LABEL: Record<AuditArea, string> = { settings: "Settings changes", admins: "Admin users", directory: "Directory", exports: "Exports", deletions: "Deletions" };
export const AREA_ICON: Record<AuditArea, LucideIcon> = { settings: SlidersHorizontal, admins: User, directory: Building2, exports: Download, deletions: Trash2 };

export function AuditTile({ e, size = "md" }: { e: AuditEntry; size?: "md" | "lg" }) {
  const Icon = AUDIT_ICON[e.icon];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg",
        size === "lg" ? "size-10" : "size-9",
        e.danger ? "bg-danger-soft text-danger" : e.icon === "export" ? "bg-brand-50 text-brand-500" : "bg-surface-page text-ink-muted"
      )}
    >
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

export function downloadCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const auditCsv = (rows: AuditEntry[]) =>
  [
    "Entry,When,Area,What changed,From and to,Who,Sensitive",
    ...rows.map((e) => [e.id, e.at, SECTION_LABEL[e.section], e.title, e.change, person(e.whoId)?.name ?? "", e.danger ? "Yes" : ""].map(cell).join(",")),
  ].join("\n");

/** Read-only side drawer for one audit entry. */
export function AuditEntryDrawer({ entry, now, onClose }: { entry: AuditEntry | null; now: number; onClose: () => void }) {
  return (
    <Dialog open={entry !== null} onClose={onClose} label="Audit entry" placement="right" className="max-w-[480px]">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="text-lg font-medium">Audit entry</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {entry && (
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="flex items-center gap-3">
            <AuditTile e={entry} />
            <div>
              <p className={cn("text-lg font-medium", entry.danger ? "text-danger" : "text-ink")}>{entry.title}</p>
              <p className="text-xs text-ink-subtle">
                {auditWhen(entry.at, now)} · {entry.id}
              </p>
            </div>
          </div>
          <p className={cn("flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs", entry.danger ? "bg-danger-soft text-danger" : "bg-surface-page text-ink-muted")}>
            <Lock className="size-3.5 shrink-0" aria-hidden /> This record cannot be edited or deleted by anyone, including Ifedayo.
          </p>
          <dl className="rounded-xl border border-line px-4 py-1 text-sm">
            {[
              ["Area", SECTION_LABEL[entry.section]],
              ["From and to", entry.change],
              ["Who", person(entry.whoId)?.name ?? "Removed admin"],
              ["When", new Date(entry.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) + " WAT"],
              ...(entry.danger ? [["Sensitive", "Yes"]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 border-b border-line py-3 last:border-0">
                <dt className="text-ink-subtle">{k}</dt>
                <dd className="text-right font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          {entry.detail && <p className="rounded-xl border border-line p-4 text-sm leading-6 text-ink-muted">{entry.detail}</p>}
        </div>
      )}
      <div className="flex justify-end border-t border-line px-6 py-4">
        <Button variant="dark" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
