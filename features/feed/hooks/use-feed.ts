"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { feedService, isAllSisters } from "@/services/feed.service";
import { spacesService } from "@/services/spaces.service";
import type { CreateFeedPostInput, FeedPage, FeedPost, FeedTab, Thread, ThreadSort } from "../types";

export const feedKeys = {
  all: ["feed"] as const,
  list: (tab: FeedTab) => [...feedKeys.all, "list", tab] as const,
  thread: (id: string, sort: ThreadSort) => [...feedKeys.all, "thread", id, sort] as const,
  trending: () => [...feedKeys.all, "trending"] as const,
  nearby: () => [...feedKeys.all, "nearby"] as const,
  spaces: () => [...feedKeys.all, "spaces"] as const,
  mentions: (q: string) => [...feedKeys.all, "mentions", q] as const,
};

export function useFeed(tab: FeedTab) {
  return useInfiniteQuery({
    queryKey: feedKeys.list(tab),
    queryFn: ({ pageParam, signal }) => feedService.feed(tab, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNext && last.nextCursor ? last.nextCursor : undefined),
  });
}

export function useThread(id: string, sort: ThreadSort) {
  return useInfiniteQuery({
    queryKey: feedKeys.thread(id, sort),
    queryFn: ({ pageParam, signal }) => feedService.thread(id, sort, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNext && last.nextCursor ? last.nextCursor : undefined),
  });
}

export const useTrending = () => useQuery({ queryKey: feedKeys.trending(), queryFn: ({ signal }) => feedService.trending(signal), staleTime: 5 * 60_000 });

/** Sisters near the signed-in account. Empty (and the card hidden) when she shares no location or city. */
export const useNearby = () => useQuery({ queryKey: feedKeys.nearby(), queryFn: ({ signal }) => feedService.nearby(signal), staleTime: 5 * 60_000, retry: false });

/** Where a post can go: All Sisters first, then the other live spaces. */
export function usePostTargets() {
  return useQuery({
    queryKey: feedKeys.spaces(),
    queryFn: () => spacesService.getSpaces(),
    staleTime: 10 * 60_000,
    select: (spaces) => {
      const live = spaces.filter((s) => !s.archivedAt);
      const all = live.find(isAllSisters);
      return { allSistersId: all?.id, spaces: live.filter((s) => s !== all).sort((a, b) => a.name.localeCompare(b.name)) };
    },
  });
}

export function useMentionSearch(q: string) {
  return useQuery({
    queryKey: feedKeys.mentions(q),
    queryFn: ({ signal }) => feedService.searchMembers(q, signal),
    enabled: q.length >= 1,
    staleTime: 60_000,
  });
}

/* ---------- Optimistic edits to a post wherever it is cached ---------- */

type FeedCache = InfiniteData<FeedPage, string | undefined>;
type ThreadCache = InfiniteData<Thread, string | undefined>;

function patchPost(qc: QueryClient, id: string, fn: (p: FeedPost) => FeedPost) {
  const edit = (p: FeedPost) => (p.id === id ? fn(p) : p);
  qc.setQueriesData<FeedCache | ThreadCache>({ queryKey: feedKeys.all }, (data) => {
    if (!data || !("pages" in data)) return data;
    return {
      ...data,
      pages: data.pages.map((pg) => ({ ...pg, items: pg.items.map(edit), ...("post" in pg ? { post: edit(pg.post) } : {}) })),
    } as FeedCache | ThreadCache;
  });
}

function dropPost(qc: QueryClient, id: string) {
  qc.setQueriesData<FeedCache | ThreadCache>({ queryKey: feedKeys.all }, (data) => {
    if (!data || !("pages" in data)) return data;
    return { ...data, pages: data.pages.map((pg) => ({ ...pg, items: pg.items.filter((p) => p.id !== id) })) } as FeedCache | ThreadCache;
  });
}

function useOptimistic<V>(run: (v: V) => Promise<unknown>, edit: (v: V) => { id: string; fn: (p: FeedPost) => FeedPost }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: feedKeys.all });
      const { id, fn } = edit(v);
      patchPost(qc, id, fn);
    },
    onError: () => qc.invalidateQueries({ queryKey: feedKeys.all }),
  });
}

export const useLikePost = () =>
  useOptimistic(
    (p: FeedPost) => feedService.like(p.id, !p.liked),
    (p) => ({ id: p.id, fn: (x) => ({ ...x, liked: !p.liked, likes: Math.max(0, x.likes + (p.liked ? -1 : 1)) }) }),
  );

export const useSavePost = () =>
  useOptimistic(
    (p: FeedPost) => feedService.save(p.id, !p.saved),
    (p) => ({ id: p.id, fn: (x) => ({ ...x, saved: !p.saved, saves: Math.max(0, x.saves + (p.saved ? -1 : 1)) }) }),
  );

export function useRepost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: FeedPost) => feedService.repost(p.id),
    onSuccess: (_id, p) => patchPost(qc, p.id, (x) => ({ ...x, reposted: true, reposts: x.reposts + 1 })),
  });
}

export function useUndoRepost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ repostId }: { post: FeedPost; repostId: string }) => feedService.unrepost(repostId),
    onSuccess: (_r, { post }) => patchPost(qc, post.id, (x) => ({ ...x, reposted: false, reposts: Math.max(0, x.reposts - 1) })),
  });
}

export function usePinPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: FeedPost) => feedService.pin(p.id, !p.pinned),
    onSuccess: () => qc.invalidateQueries({ queryKey: feedKeys.all }),
  });
}

export function useCreateFeedPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFeedPostInput) => feedService.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: feedKeys.all }),
  });
}

export function useRemovePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ post, reason, warn }: { post: FeedPost; reason: string; warn: boolean }) => feedService.remove(post.id, reason, warn && !post.anonymous),
    onSuccess: (_r, { post }) => {
      dropPost(qc, post.id);
      if (post.parentId) patchPost(qc, post.parentId, (x) => ({ ...x, replies: Math.max(0, x.replies - 1) }));
    },
  });
}

export function useWarnAuthor() {
  return useMutation({
    mutationFn: ({ memberId, reason, message }: { memberId: string; reason: string; message?: string }) => feedService.warn(memberId, reason, message),
  });
}

export function useFollow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => feedService.follow(id, on),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: feedKeys.nearby() });
      qc.invalidateQueries({ queryKey: feedKeys.list("following") });
    },
  });
}
