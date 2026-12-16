"use client";

import { Bell, BookOpen, CalendarDays, CreditCard, MessageCircle, ShieldCheck, ShoppingBag, Smartphone, User, Users, type LucideIcon } from "lucide-react";
import { create } from "zustand";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { CHANNEL_LABEL, TIER_LABEL } from "../data/mock";
import type { AnnouncementStatus, Audience, CategoryIcon, Channel, TicketPriority, TicketStatus } from "../types";

const TZ = "Africa/Lagos";
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });

/** "12 Oct 2026, 6:00 PM". */
export function dateTime(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  return `${date}, ${time}`;
}

/** "29 Oct at 10:00 AM". */
export function shortWhen(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ })}`;
}

/** "8 min ago", "3 hrs ago", "Yesterday", "4 days ago". */
export function updatedAgo(iso: string, now: number) {
  const t = new Date(iso).getTime();
  const min = Math.max(0, Math.round((now - t) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (dayKey(t) === dayKey(now)) return `${Math.floor(min / 60)} ${Math.floor(min / 60) === 1 ? "hr" : "hrs"} ago`;
  if (dayKey(t) === dayKey(now - 86_400_000)) return "Yesterday";
  return `${Math.max(2, Math.round(min / 1440))} days ago`;
}

/** "Today, 11:42 AM" for the conversation. */
export function messageTime(iso: string, now: number) {
  const t = new Date(iso).getTime();
  const time = new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  if (dayKey(t) === dayKey(now)) return `Today, ${time}`;
  if (dayKey(t) === dayKey(now - 86_400_000)) return `Yesterday, ${time}`;
  return `${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })}, ${time}`;
}

/* ---------------- Announcements ---------------- */

export const CHANNEL_ICON: Record<Channel, LucideIcon> = { push: Bell, in_app: Smartphone };

export function ChannelChips({ channels }: { channels: Channel[] }) {
  if (!channels.length) return <span className="text-ink-subtle">—</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {channels.map((c) => {
        const Icon = CHANNEL_ICON[c];
        return (
          <span key={c} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs text-ink-muted">
            <Icon className="size-3" aria-hidden /> {CHANNEL_LABEL[c]}
          </span>
        );
      })}
    </span>
  );
}

export function AudienceCell({ audience }: { audience: Audience }) {
  if (audience.kind === "all") return <span className="whitespace-nowrap">All members</span>;
  if (audience.kind === "space") return <Badge tone="info" className="max-w-[160px] truncate">{audience.spaceName ?? "Space"}</Badge>;
  return (
    <span className="flex flex-wrap gap-1">
      {audience.tiers.map((t) => (
        <Badge key={t} tone="violet" className="whitespace-nowrap px-2 py-0.5">
          {TIER_LABEL[t]}
        </Badge>
      ))}
    </span>
  );
}

const ANN_STATUS: Record<AnnouncementStatus, { label: string; tone: "success" | "warning" | "neutral" | "info" | "danger" }> = {
  sent: { label: "Sent", tone: "success" },
  scheduled: { label: "Scheduled", tone: "warning" },
  draft: { label: "Draft", tone: "neutral" },
  sending: { label: "Sending", tone: "info" },
  failed: { label: "Failed", tone: "danger" },
};

export function AnnouncementStatusBadge({ status }: { status: AnnouncementStatus }) {
  const s = ANN_STATUS[status];
  return (
    <Badge tone={s.tone} className={cn("px-2.5 py-1 text-[13px]", status === "draft" && "border-0 bg-surface-page")}>
      {s.label}
    </Badge>
  );
}

/* ---------------- Support ---------------- */

export const PRIORITY_LABEL: Record<TicketPriority, string> = { high: "High", normal: "Normal", low: "Low" };
export const PRIORITY_DOT: Record<TicketPriority, string> = { high: "bg-danger", normal: "bg-ink-subtle", low: "bg-[#d5d8de]" };

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <Badge tone={priority === "high" ? "danger" : "neutral"} className={cn("px-2.5 py-1 text-[13px]", priority !== "high" && "border-0 bg-surface-page")}>
      {PRIORITY_LABEL[priority]}
    </Badge>
  );
}

const TICKET_STATUS: Record<TicketStatus, { label: string; tone: "info" | "warning" | "success" }> = {
  open: { label: "Open", tone: "info" },
  waiting: { label: "Waiting on member", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const s = TICKET_STATUS[status];
  return (
    <Badge tone={s.tone} className="whitespace-nowrap px-2.5 py-1 text-[13px]">
      {s.label}
    </Badge>
  );
}

/* ---------------- Help Centre ---------------- */

export const CATEGORY_ICON: Record<CategoryIcon, LucideIcon> = {
  user: User,
  card: CreditCard,
  message: MessageCircle,
  book: BookOpen,
  calendar: CalendarDays,
  shield: ShieldCheck,
  users: Users,
  bag: ShoppingBag,
};

export function CategoryTile({ icon, color, size = "md" }: { icon: CategoryIcon; color: string; size?: "sm" | "md" }) {
  const Icon = CATEGORY_ICON[icon];
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-lg", size === "sm" ? "size-7" : "size-9")} style={{ background: `${color}1a`, color }}>
      <Icon className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden />
    </span>
  );
}

/* ---------------- Page-level UI state (header buttons ↔ tabs) ---------------- */

interface CommsUi {
  /** null = closed, "new" = new announcement, otherwise the id being opened. */
  compose: string | null;
  setCompose: (v: string | null) => void;
  categoryId: string | null;
  setCategoryId: (id: string) => void;
  /** Question opened for editing in the Help Centre. */
  openQuestionId: string | null;
  setOpenQuestionId: (id: string | null) => void;
}

export const useCommsUi = create<CommsUi>((set) => ({
  compose: null,
  setCompose: (compose) => set({ compose }),
  categoryId: null,
  setCategoryId: (categoryId) => set({ categoryId, openQuestionId: null }),
  openQuestionId: null,
  setOpenQuestionId: (openQuestionId) => set({ openQuestionId }),
}));
