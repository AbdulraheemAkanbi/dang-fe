"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Badge, LimitPeriod, PointAction, Rarity, RewardTier } from "../types";

/** The design's four categories (the API takes any text); others get a neutral tag. */
export const CATEGORY: Record<string, { label: string; className: string }> = {
  community: { label: "Community", className: "bg-[#14c2f0] text-white" },
  events: { label: "Events", className: "bg-ink text-white" },
  challenges: { label: "Challenges", className: "bg-[#f2b632] text-white" },
  learning: { label: "Learning", className: "bg-brand-500 text-white" },
};
export const CATEGORY_NAMES = ["Community", "Events", "Challenges", "Learning"];

export const PERIOD_LABEL: Record<LimitPeriod, string> = { none: "Every time", day: "Per day", week: "Per week", month: "Per month", ever: "Ever" };

/** "Every time", "1 Per Day", "3 Per Week", "Once". */
export function frequencyLabel(a: Pick<PointAction, "limitPeriod" | "limitCount">): string {
  if (a.limitPeriod === "none") return "Every time";
  if (a.limitPeriod === "ever") return a.limitCount === 1 ? "Once" : `${a.limitCount} times ever`;
  const unit = { day: "Day", week: "Week", month: "Month" }[a.limitPeriod];
  return `${a.limitCount} Per ${unit}`;
}

export const TIER_LABEL: Record<RewardTier, string> = { free: "All Tiers", baby: "DANG Baby and above", boss: "DANG Boss and above", leader: "DANG Leader and above", inner_circle: "Inner Circle only" };

export function CategoryTag({ category }: { category: string }) {
  const c = CATEGORY[category.toLowerCase()] ?? { label: category || "Other", className: "bg-surface-page text-ink" };
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-1 text-xs", c.className)}>● {c.label}</span>;
}

/**
 * Inline number editor used in tables ("[10] pts"). Commits on blur or Enter,
 * reverts on Escape or invalid input.
 */
export function PointsInput({ value, label, onCommit, disabled }: { value: number; label: string; onCommit: (n: number) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(value);
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (Number.isInteger(n) && n >= 0 && n <= 100_000 && n !== value) onCommit(n);
    setDraft(null);
  };
  return (
    <span className="inline-flex items-center gap-2">
      <input
        aria-label={label}
        inputMode="numeric"
        disabled={disabled}
        value={shown}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        className="h-9 w-14 rounded-md border border-line bg-white text-center text-sm text-ink focus:border-brand-500"
      />
      <span className="text-sm text-ink-muted">pts</span>
    </span>
  );
}

export const TINT: Record<Badge["tint"], { card: string; blob: string }> = {
  green: { card: "bg-[#e9f8e4]", blob: "bg-[#c9efbd]" },
  pink: { card: "bg-[#fde7ea]", blob: "bg-[#f9cdd4]" },
  amber: { card: "bg-[#fff4df]", blob: "bg-[#fde3b0]" },
  blue: { card: "bg-[#e6f1fd]", blob: "bg-[#c8e0fb]" },
  violet: { card: "bg-[#efe9fd]", blob: "bg-[#ddd0fb]" },
};

export const RARITY: Record<Rarity, string> = {
  common: "bg-white/70 text-ink-muted",
  uncommon: "bg-emerald-100 text-emerald-700",
  rare: "bg-blue-100 text-blue-600",
  epic: "bg-pink-100 text-pink-600",
  legendary: "bg-amber-100 text-amber-600",
};

/** Emoji inside a soft blob, as on the badge cards. */
export function BadgeArt({ badge, size = "md" }: { badge: Pick<Badge, "emoji" | "tint"> & { imageUrl?: string }; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn("flex items-center justify-center shadow-[inset_0_0_0_6px_rgb(255_255_255/0.5)]", TINT[badge.tint].blob, size === "lg" ? "size-24 text-4xl" : "size-20 text-3xl")}
      style={{ borderRadius: "42% 58% 55% 45% / 48% 42% 58% 52%" }}
    >
      {badge.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={badge.imageUrl} alt="" className="size-3/5 object-contain" />
      ) : (
        badge.emoji
      )}
    </span>
  );
}

