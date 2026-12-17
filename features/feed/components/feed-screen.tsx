"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useNow } from "@/features/events/components/live-sessions";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useFeed } from "../hooks/use-feed";
import type { FeedTab } from "../types";
import { ComposerCard } from "./composer";
import { usePostActions } from "./post-actions";
import { PostCard } from "./post-card";
import { NearbyCard, TrendingCard } from "./side-cards";

const TABS: { tab: FeedTab; label: string; href: string }[] = [
  { tab: "for_you", label: "For you", href: "/home" },
  { tab: "following", label: "Following", href: "/home?tab=following" },
];

/** Header, For you / Following tabs, and the right-hand column. Shared by the feed and a thread. */
export function FeedLayout({ tab, children }: { tab: FeedTab; children: ReactNode }) {
  return (
    <div className="grid items-start gap-[34px] lg:grid-cols-[minmax(0,676px)_minmax(0,393px)] xl:justify-between">
      <div className="min-w-0">
        <h1 className="font-heading text-[26px] font-medium text-ink">Community feed</h1>
        <p className="mt-1 text-sm text-ink-muted">The feed members see, exactly as they see it.</p>
        <nav aria-label="Feed" className="mt-5 grid grid-cols-2">
          {TABS.map((t) => (
            <Link
              key={t.tab}
              href={t.href}
              aria-current={t.tab === tab ? "page" : undefined}
              className={cn("relative pb-3 text-center text-[15px]", t.tab === tab ? "font-medium text-ink" : "text-ink-muted hover:text-ink")}
            >
              {t.label}
              {t.tab === tab && <span className="absolute bottom-0 left-1/2 h-[3px] w-14 -translate-x-1/2 rounded-full bg-brand-500" />}
            </Link>
          ))}
        </nav>
        <div className="mt-5 space-y-4">{children}</div>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-4">
        <TrendingCard />
        <NearbyCard />
      </aside>
    </div>
  );
}

function SkeletonPost() {
  return (
    <div className="rounded-[20px] bg-white p-[18px]">
      <div className="flex gap-3">
        <div className="size-[42px] animate-pulse rounded-full bg-surface-page" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3 w-40 animate-pulse rounded bg-surface-page" />
          <div className="h-3 w-24 animate-pulse rounded bg-surface-page" />
        </div>
      </div>
      <div className="mt-4 h-12 animate-pulse rounded bg-surface-page" />
    </div>
  );
}

export function FeedScreen({ tab }: { tab: FeedTab }) {
  const now = useNow(60_000);
  const feed = useFeed(tab);
  const actions = usePostActions();
  const posts = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const more = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;

  // Load the next page as the end of the list comes into view.
  useEffect(() => {
    const el = more.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && !isFetchingNextPage && fetchNextPage(), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <FeedLayout tab={tab}>
      <ComposerCard />
      {feed.isPending ? (
        <>
          <SkeletonPost />
          <SkeletonPost />
        </>
      ) : feed.isError ? (
        <div className="rounded-[20px] bg-white p-8 text-center">
          <p className="font-medium text-ink">Couldn’t load the feed</p>
          <p className="mt-1 text-sm text-ink-muted">{errorMessage(feed.error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => feed.refetch()}>
            Try again
          </Button>
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-[20px] bg-white p-8 text-center">
          <p className="font-medium text-ink">{tab === "following" ? "Nothing from people you follow yet" : "Nothing in the feed yet"}</p>
          <p className="mt-1 text-sm text-ink-muted">{tab === "following" ? "Posts from members this account follows show here." : "Posts members can see show here as they come in."}</p>
        </div>
      ) : (
        posts.map((p) => <PostCard key={p.id} post={p} now={now} menu={actions.menu(p)} />)
      )}
      <div ref={more} />
      {isFetchingNextPage && <SkeletonPost />}
      {!hasNextPage && posts.length > 5 && <p className="py-4 text-center text-xs text-ink-subtle">You’re all caught up.</p>}
      {actions.dialogs}
    </FeedLayout>
  );
}
