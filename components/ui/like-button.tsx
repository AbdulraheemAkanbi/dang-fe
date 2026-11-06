"use client";

import { Heart } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";

/**
 * Optimistic like state for one item: flips straight away, saves in the background,
 * and snaps back (with a toast) if the save fails.
 */
export function useLikeToggle({ liked, count, toggle }: { liked: boolean; count: number; toggle: () => Promise<unknown> }) {
  const toast = useToastStore((s) => s.push);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const shown = optimistic ?? liked;
  return {
    liked: shown,
    count: count + (shown === liked ? 0 : shown ? 1 : -1),
    onClick: () => {
      setOptimistic(!shown);
      toggle()
        .catch(() => toast({ tone: "error", title: shown ? "Couldn’t remove your like" : "Couldn’t like that", description: "Please try again." }))
        .finally(() => setOptimistic(null));
    },
  };
}

/** Heart that is outlined by default and red only once the signed-in admin has liked the item. */
export function LikeButton({ liked, onClick, label = "post", className }: { liked: boolean; onClick: () => void; label?: string; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={liked ? `Unlike this ${label}` : `Like this ${label}`}
      onClick={(e) => {
        // Cards are often clickable themselves; a like shouldn't also open the card.
        e.stopPropagation();
        onClick();
      }}
      className={cn("-m-1 rounded-full p-1 transition-transform hover:bg-black/5 active:scale-90", className)}
    >
      <Heart className={cn("size-5 transition-colors", liked ? "fill-danger text-danger" : "text-ink")} aria-hidden />
    </button>
  );
}
