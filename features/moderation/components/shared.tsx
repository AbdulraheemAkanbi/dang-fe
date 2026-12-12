"use client";

import {
  ArrowUpRight,
  Ban,
  ChevronRight,
  CircleCheck,
  Clock,
  FileText,
  Flag,
  LifeBuoy,
  LockOpen,
  MessageCircle,
  Sparkles,
  Trash2,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import type { CrisisStatus, LogAction, Priority, ReportKind, ReportStatus } from "../types";
import { KIND_LABEL, PRIORITY_LABEL } from "../data/labels";
import { useModerators } from "../hooks/use-moderation";

const TZ = "Africa/Lagos";
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });

/** "12 min ago", "3 hrs ago", "Yesterday", "2 days ago", "14 Sep 2026". */
export function timeAgo(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  const min = Math.max(0, Math.round((now - t) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60 && dayKey(t) === dayKey(now)) {
    const h = Math.floor(min / 60);
    return `${h} ${h === 1 ? "hr" : "hrs"} ago`;
  }
  if (dayKey(t) === dayKey(now - 86_400_000)) return "Yesterday";
  const days = Math.max(2, Math.round(min / 1440));
  if (days < 7) return `${days} days ago`;
  return dateLong(iso);
}

/** "Today, 14:12", "Yesterday, 18:02", "23 Oct, 08:00". */
export function clock(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  const time = new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  if (dayKey(t) === dayKey(now)) return `Today, ${time}`;
  if (dayKey(t) === dayKey(now - 86_400_000)) return `Yesterday, ${time}`;
  return `${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })}, ${time}`;
}

/** "14 Sep 2026". */
export const dateLong = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });

/** "27 Oct 2026, 09:40 WAT". */
export const dateTimeWat = (iso: string) =>
  `${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ })}, ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ })} WAT`;

export const firstName = (name: string) => name.split(" ")[0] ?? name;

/* ---------------- Pills and badges ---------------- */

const KIND_STYLE: Record<ReportKind, { cls: string; Icon: LucideIcon }> = {
  post: { cls: "bg-brand-50 text-brand-500", Icon: FileText },
  reply: { cls: "bg-success-soft text-[#2f8a74]", Icon: MessageCircle },
  message: { cls: "bg-blue-50 text-blue-600", Icon: MessageCircle },
  profile: { cls: "bg-[#fdf0e3] text-[#c2701f]", Icon: User },
};

export function KindPill({ kind }: { kind: ReportKind }) {
  const s = KIND_STYLE[kind];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[13px]", s.cls)}>
      <s.Icon className="size-3.5" aria-hidden />
      {KIND_LABEL[kind]}
    </span>
  );
}

/** Icon used in the Kind filter menu. */
export function KindIcon({ kind }: { kind: ReportKind }) {
  const s = KIND_STYLE[kind];
  return (
    <span className={cn("flex size-8 items-center justify-center rounded-lg", s.cls)}>
      <s.Icon className="size-4" aria-hidden />
    </span>
  );
}

const PRIORITY_TONE: Record<Priority, "danger" | "neutral"> = { high: "danger", normal: "neutral", low: "neutral" };
export const PRIORITY_DOT: Record<Priority, string> = { high: "bg-danger", normal: "bg-ink-subtle", low: "bg-[#d5d8de]" };

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <Badge
      tone={PRIORITY_TONE[priority]}
      className={cn("px-2.5 py-1 text-[13px]", priority === "low" && "text-ink-subtle", priority !== "high" && "border-0 bg-surface-page")}
    >
      {PRIORITY_LABEL[priority]}
    </Badge>
  );
}

const REPORT_STATUS: Record<ReportStatus, { label: string; tone: "info" | "warning" | "success" }> = {
  open: { label: "Open", tone: "info" },
  in_review: { label: "In review", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
};

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const s = REPORT_STATUS[status];
  return (
    <Badge tone={s.tone} className="whitespace-nowrap px-2.5 py-1 text-[13px]">
      {s.label}
    </Badge>
  );
}

export const CRISIS_STATUS: Record<CrisisStatus, { label: string; tone: "danger" | "warning" | "success"; dot: string }> = {
  needs_human: { label: "Urgent", tone: "danger", dot: "bg-danger" },
  checked_in: { label: "Checked in", tone: "warning", dot: "bg-[#c2701f]" },
  closed: { label: "Closed", tone: "success", dot: "bg-success" },
};

export function CrisisStatusBadge({ status }: { status: CrisisStatus }) {
  const s = CRISIS_STATUS[status];
  return (
    <Badge tone={s.tone} className="whitespace-nowrap px-2.5 py-1 text-[13px]">
      {s.label}
    </Badge>
  );
}

export function AnonymousPill() {
  return (
    <Badge tone="violet" className="px-2 py-0.5 text-[11px]">
      Anonymous
    </Badge>
  );
}

/** Flag + count; four or more reports turns red. */
export function ReportsCount({ count }: { count: number }) {
  const hot = count >= 4;
  return (
    <span className={cn("inline-flex items-center gap-2 font-medium", hot ? "text-danger" : "text-ink")} aria-label={`${count} reports`}>
      <Flag className={cn("size-4", !hot && "text-ink-muted")} aria-hidden />
      {count}
    </span>
  );
}

export function ModeratorChip({ id, empty = "Nobody yet" }: { id: string | null | undefined; empty?: string }) {
  const m = useModerators().find(id);
  if (!m) return <span className="text-ink-subtle">{empty}</span>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-ink">
      <Avatar name={m.name} src={m.avatarUrl} className="size-7" />
      <span className="font-medium">{m.short}</span>
    </span>
  );
}

/* ---------------- Action icons (dialogs, take-action list, log rows, toasts) ---------------- */

export const ACTION_STYLE: Record<LogAction, { Icon: LucideIcon; tile: string; danger?: boolean }> = {
  warn: { Icon: Flag, tile: "bg-[#fdf0e3] text-[#c2701f]" },
  suspend: { Icon: Clock, tile: "bg-[#fdf0e3] text-[#c2701f]" },
  lift: { Icon: LockOpen, tile: "bg-success-soft text-success" },
  ban: { Icon: Ban, tile: "bg-danger-soft text-danger", danger: true },
  remove: { Icon: Trash2, tile: "bg-danger-soft text-danger" },
  dismiss: { Icon: CircleCheck, tile: "bg-success-soft text-success" },
  unmask: { Icon: LockOpen, tile: "bg-danger-soft text-danger", danger: true },
  checkin: { Icon: Sparkles, tile: "bg-brand-50 text-brand-500" },
  resources: { Icon: LifeBuoy, tile: "bg-success-soft text-success" },
  checked_in: { Icon: CircleCheck, tile: "bg-success-soft text-success" },
  escalate: { Icon: ArrowUpRight, tile: "bg-[#fdf0e3] text-[#c2701f]" },
  approve: { Icon: CircleCheck, tile: "bg-success-soft text-success" },
  reject: { Icon: Trash2, tile: "bg-danger-soft text-danger" },
  close: { Icon: CircleCheck, tile: "bg-surface-page text-ink-muted" },
  other: { Icon: Flag, tile: "bg-surface-page text-ink-muted" },
};

export function ActionTile({ action, size = "md" }: { action: LogAction; size?: "md" | "lg" }) {
  const s = ACTION_STYLE[action];
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-lg", s.tile, size === "lg" ? "size-12 rounded-xl" : "size-9")}>
      <s.Icon className={size === "lg" ? "size-6" : "size-4"} aria-hidden />
    </span>
  );
}

/** One row in "Take action" / "Start here". */
export function ActionRow({
  action,
  title,
  description,
  danger,
  disabled,
  onClick,
}: {
  action: LogAction;
  title: string;
  description: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-surface-page disabled:pointer-events-none disabled:opacity-50"
    >
      <ActionTile action={action} />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-medium", danger ? "text-danger" : "text-ink")}>{title}</span>
        <span className="block text-xs text-ink-subtle">{description}</span>
      </span>
      <ChevronRight className="size-4 text-ink-subtle" aria-hidden />
    </button>
  );
}

/* ---------------- Dialog shell for every moderation action ---------------- */

export function ActionDialog({
  open,
  action,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "dark",
  confirmDisabled,
  loading,
  onCancel,
  onConfirm,
  className,
}: {
  open: boolean;
  action: LogAction;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  /** Defaults to "Cancel". */
  cancelLabel?: string;
  confirmVariant?: "dark" | "danger" | "primary";
  confirmDisabled?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** Overrides the width, e.g. the wider unmask dialog. */
  className?: string;
}) {
  return (
    <Dialog open={open} onClose={onCancel} label={title} placement="center" dismissible={!loading} className={cn("w-full max-w-[480px]", className)}>
      <form
        className="relative p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirmDisabled && !loading) onConfirm();
        }}
      >
        <button type="button" onClick={onCancel} aria-label="Close" className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5">
          <X className="size-4" aria-hidden />
        </button>
        <ActionTile action={action} size="lg" />
        <h2 className="mt-4 font-heading text-xl font-medium">{title}</h2>
        <div className="mt-1.5 text-sm leading-6 text-ink-muted">{description}</div>
        {children && <div className="mt-4 space-y-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant={confirmVariant} size="lg" loading={loading} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
      {children}
    </label>
  );
}
