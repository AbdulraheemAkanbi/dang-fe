"use client";

import { Droplet, Gift, Sparkles, SprayCan, Star, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import type { DropStatus, DropTier, TesterStatus, WouldBuy } from "../types";

type Tone = NonNullable<BadgeProps["tone"]>;

export const DROP_STATUS: Record<DropStatus, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "success" },
  upcoming: { label: "Upcoming", tone: "brand" },
  expired: { label: "Expired", tone: "danger" },
  draft: { label: "Draft", tone: "warning" },
};

export const TESTER_STATUS: Record<TesterStatus, { label: string; tone: Tone }> = {
  selected: { label: "Selected", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  pending: { label: "Pending Action", tone: "warning" },
};

export const WOULD_BUY: Record<WouldBuy, { label: string; tone: Tone }> = {
  yes: { label: "Yes", tone: "success" },
  no: { label: "No", tone: "danger" },
  maybe: { label: "Maybe", tone: "warning" },
};

export const TIER_LABEL: Record<DropTier, string> = {
  FREE: "Everyone",
  BABY: "DANG Baby and up",
  BOSS: "DANG Boss and up",
  LEADER: "DANG Leader and up",
  INNER_CIRCLE: "Inner Circle only",
};

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  return <Badge tone={tone}>{label}</Badge>;
}

const THUMB: { match: RegExp; icon: LucideIcon; className: string }[] = [
  { match: /serum/i, icon: Droplet, className: "bg-[#efb26a] text-[#7a3e0a]" },
  { match: /butter/i, icon: Gift, className: "bg-[#efe3cf] text-[#8a6a3c]" },
  { match: /oud|parfum|fragrance/i, icon: SprayCan, className: "bg-[#d6e9fb] text-[#1f3f8f]" },
  { match: /hair|oil/i, icon: Sparkles, className: "bg-[#2b2522] text-[#e9c79a]" },
];

/** Product image, or a tinted placeholder keyed off the product name until real photos exist. */
export function ProductThumb({ title, imageUrl, className }: { title: string; imageUrl?: string | undefined; className?: string }) {
  if (imageUrl) {
    // Uploaded/blob URLs aren't known to next/image ahead of time.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt="" className={cn("size-[46px] shrink-0 rounded-md object-cover", className)} />;
  }
  const style = THUMB.find((t) => t.match.test(title)) ?? THUMB[0]!;
  const Icon = style.icon;
  return (
    <span aria-hidden className={cn("flex size-[46px] shrink-0 items-center justify-center rounded-md", style.className, className)}>
      <Icon className="size-1/2" strokeWidth={1.5} />
    </span>
  );
}

export function PersonCell({ name, username, avatarUrl }: { name: string; username: string; avatarUrl?: string | undefined }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar name={name} src={avatarUrl} className="size-[46px]" />
      <span className="leading-tight">
        <span className="block text-[15px] font-medium text-ink">{name}</span>
        <span className="mt-1 block text-sm text-ink-muted">@{username}</span>
      </span>
    </span>
  );
}

export function InterestTags({ interests }: { interests: readonly string[] }) {
  return (
    <span className="flex flex-wrap gap-2">
      {interests.map((i) => (
        <Badge key={i} tone="brand">
          {i}
        </Badge>
      ))}
    </span>
  );
}

export function Stars({ rating, size = "sm" }: { rating: number | null; size?: "sm" | "lg" }) {
  if (rating === null) return <span className="text-sm text-ink-muted">No rating</span>;
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          className={cn(
            size === "lg" ? "size-5" : "size-3.5",
            i < rating ? "fill-[#d9a240] text-[#d9a240]" : "fill-none text-[#d9a240]"
          )}
        />
      ))}
    </span>
  );
}

interface DetailDrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  footer: ReactNode;
  dismissible?: boolean;
  children: ReactNode;
}

/** Right-hand drawer with the details card + pinned footer used across the Lifestyle tabs. */
export function DetailDrawer({ open, title, onClose, footer, dismissible = true, children }: DetailDrawerProps) {
  return (
    <Dialog open={open} onClose={onClose} label={title} placement="right" dismissible={dismissible}>
      <DialogHeader title={title} onClose={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
      <footer className="flex flex-wrap items-center gap-3 px-4 py-5 sm:px-6">{footer}</footer>
    </Dialog>
  );
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right text-ink">{children}</span>
    </div>
  );
}
