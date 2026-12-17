"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useFollow, useNearby, useTrending } from "../hooks/use-feed";
import { fmt } from "./post-card";

const card = "rounded-[20px] bg-white p-[18px] shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

type Row = { key: string; title: string; sub: string; href?: string; fresh?: boolean };

/** Spaces with the most new members (7 days) and the top hashtags (24 hours), ranked. */
export function TrendingCard() {
  const { data, isPending, isError } = useTrending();
  const [all, setAll] = useState(false);
  const rows: Row[] = [
    ...(data?.spaces ?? []).map((s, i) => ({
      key: `s-${s.id || s.name}`,
      title: `${fmt(s.newMembers)} sister${s.newMembers === 1 ? "" : "s"} joined ${s.name}`,
      sub: s.members !== undefined ? `${fmt(s.members)} members now` : "This week",
      href: s.id ? `/community/spaces/${s.id}` : undefined,
      fresh: i === 0,
    })),
    ...(data?.hashtags ?? []).map((t) => ({
      key: `t-${t.tag}`,
      title: t.title ?? `#${t.tag}`,
      sub: `${fmt(t.posts)} post${t.posts === 1 ? "" : "s"} today${t.title ? ` · #${t.tag}` : ""}`,
    })),
  ];
  const shown = all ? rows : rows.slice(0, 3);
  return (
    <section className={card} aria-labelledby="trending-title">
      <div className="flex items-center justify-between">
        <h2 id="trending-title" className="font-heading text-[17px] font-medium text-ink">
          Trending in DANG
        </h2>
        {rows.length > 3 && (
          <button type="button" onClick={() => setAll((v) => !v)} className="text-sm text-brand-500 hover:underline">
            {all ? "Show less" : "See all"}
          </button>
        )}
      </div>
      {isPending ? (
        <div className="mt-4 space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-page" />
          ))}
        </div>
      ) : isError ? (
        <p className="mt-4 text-sm text-ink-muted">Couldn’t load what’s trending.</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">Nothing is trending yet today.</p>
      ) : (
        <ol className="mt-3">
          {shown.map((r, i) => {
            const inner = (
              <>
                <span className="w-6 shrink-0 pt-0.5 text-xs text-ink-subtle">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">{r.title}</span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{r.sub}</span>
                </span>
                {r.fresh && <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-success-accent" aria-label="Growing fastest" />}
              </>
            );
            return (
              <li key={r.key}>
                {r.href ? (
                  <Link href={r.href} className="-mx-2 flex gap-2 rounded-lg px-2 py-2.5 hover:bg-surface-page">
                    {inner}
                  </Link>
                ) : (
                  <div className="flex gap-2 py-2.5">{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Members near the signed-in account. Hidden when there are none (no shared location or city). */
export function NearbyCard() {
  const { data } = useNearby();
  const follow = useFollow();
  const toast = useToastStore((s) => s.push);
  if (!data?.items.length) return null;
  return (
    <section className={card} aria-labelledby="nearby-title">
      <div className="flex items-center justify-between">
        <h2 id="nearby-title" className="font-heading text-[17px] font-medium text-ink">
          Sisters near you
        </h2>
        {data.total > data.items.length && <span className="text-xs text-ink-muted">{fmt(data.total)} nearby</span>}
      </div>
      <ul className="mt-3 space-y-3">
        {data.items.map((m) => (
          <li key={m.id} className="flex items-center gap-3">
            <Avatar name={m.name} src={m.avatarUrl} className="size-9" />
            <Link href={`/members/${m.id}`} className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink">{m.name}</span>
              <span className="block truncate text-xs text-ink-muted">{[m.headline, m.place].filter(Boolean).join(" · ")}</span>
            </Link>
            <button
              type="button"
              disabled={follow.isPending && follow.variables?.id === m.id}
              onClick={() => follow.mutate({ id: m.id, on: !m.following }, { onError: (e) => toast({ tone: "error", title: "Couldn’t change that", description: errorMessage(e) }) })}
              className={cn(
                "rounded-full border px-4 py-1 text-xs font-medium transition-colors disabled:opacity-50",
                m.following ? "border-line bg-surface-page text-ink-muted" : "border-brand-500 text-brand-500 hover:bg-brand-50",
              )}
            >
              {m.following ? "Following" : "Follow"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
