"use client";

import {
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  CreditCard,
  Download,
  FileText,
  Gift,
  HelpCircle,
  Lock,
  LockOpen,
  Megaphone,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  User,
  UserX,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import type { AuditArea, AuditEntry, DownloadedFile } from "@/services";
import { AREA_LABEL } from "../roles";
import { auditWhen } from "./shared";

export const AREA_ICON: Record<AuditArea | "OTHER", LucideIcon> = {
  SETTINGS: SlidersHorizontal,
  ADMIN_USERS: User,
  DATA: Download,
  MODERATION: ShieldAlert,
  CONTENT: FileText,
  SPACES: Users,
  EVENTS: CalendarDays,
  ANNOUNCEMENTS: Megaphone,
  LEARNING: BookOpen,
  LIFESTYLE: ShoppingBag,
  DIRECTORY: Building2,
  HELP_CENTRE: HelpCircle,
  REWARDS: Gift,
  PAYMENTS: CreditCard,
  ACCOUNTS: User,
  OTHER: SlidersHorizontal,
};

const ACTION_ICON = { unmask: LockOpen, erase: Trash2, removeAdmin: UserX, role: Award, export: Download } satisfies Record<string, LucideIcon>;

/** A more specific icon from the action when it says what happened. */
function actionKey(e: AuditEntry): keyof typeof ACTION_ICON | null {
  const a = `${e.action} ${e.title}`.toLowerCase();
  if (a.includes("unmask")) return "unmask";
  if (/eras|delet/.test(a)) return "erase";
  if (/remove.*admin|revok/.test(a)) return "removeAdmin";
  if (a.includes("role")) return "role";
  if (a.includes("export")) return "export";
  return null;
}

export function AuditTile({ e, size = "md" }: { e: AuditEntry; size?: "md" | "lg" }) {
  const key = actionKey(e);
  const Icon = key ? ACTION_ICON[key] : AREA_ICON[e.area];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg",
        size === "lg" ? "size-10" : "size-9",
        e.sensitive ? "bg-danger-soft text-danger" : key === "export" || e.area === "DATA" ? "bg-brand-50 text-brand-500" : "bg-surface-page text-ink-muted"
      )}
    >
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

export function saveFile(file: DownloadedFile, fallbackName: string) {
  const url = URL.createObjectURL(file.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.fileName ?? fallbackName;
  a.click();
  URL.revokeObjectURL(url);
}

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
              <p className={cn("text-lg font-medium", entry.sensitive ? "text-danger" : "text-ink")}>{entry.title}</p>
              <p className="text-xs text-ink-subtle">
                {auditWhen(entry.at, now)} · {entry.id}
              </p>
            </div>
          </div>
          <p className={cn("flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs", entry.sensitive ? "bg-danger-soft text-danger" : "bg-surface-page text-ink-muted")}>
            <Lock className="size-3.5 shrink-0" aria-hidden /> This record cannot be edited or deleted by anyone, including the Owner.
          </p>
          <dl className="rounded-xl border border-line px-4 py-1 text-sm">
            {[
              ["Area", AREA_LABEL[entry.area]],
              ["From and to", entry.change || "—"],
              ["Who", entry.actor?.name ?? "Removed admin"],
              ["When", new Date(entry.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) + " WAT"],
              ...(entry.action ? [["Action", entry.action]] : []),
              ...(entry.sensitive ? [["Sensitive", "Yes"]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 border-b border-line py-3 last:border-0">
                <dt className="text-ink-subtle">{k}</dt>
                <dd className="break-all text-right font-medium text-ink">{v}</dd>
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
