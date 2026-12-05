import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { contentService, replyService, type RemovedReply } from "../api/content.service";
import type { ContentFilters, ContentInput, PublishMode, RemoveReason, ReplySort } from "../types";

export const contentKeys = {
  all: ["content"] as const,
  stats: () => [...contentKeys.all, "stats"] as const,
  list: (f: ContentFilters) => [...contentKeys.all, "list", f] as const,
  item: (id: string) => [...contentKeys.all, "item", id] as const,
  insights: (id: string) => [...contentKeys.all, "insights", id] as const,
  replies: (id: string, limit: number, sort: ReplySort) => [...contentKeys.all, "replies", id, limit, sort] as const,
};

export const useContentStats = () =>
  useQuery({ queryKey: contentKeys.stats(), queryFn: () => contentService.getStats() });

export const useContentList = (f: ContentFilters) =>
  useQuery({
    queryKey: contentKeys.list(f),
    queryFn: () => contentService.list(f),
    placeholderData: keepPreviousData,
  });

export const useContentItem = (id: string | null) =>
  useQuery({
    queryKey: contentKeys.item(id ?? ""),
    queryFn: () => contentService.get(id ?? ""),
    enabled: id !== null,
  });

function useContentMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: contentKeys.all }),
  });
}

export const useSaveContent = () =>
  useContentMutation((v: { id: string | null; input: ContentInput }) => contentService.save(v.id, v.input));

export const usePublishContent = () =>
  useContentMutation((v: { id: string; mode: PublishMode }) => contentService.publish(v.id, v.mode));

export const useUnpublishContent = () =>
  useContentMutation((id: string) => contentService.unpublish(id));

export const usePinContent = () =>
  useContentMutation((v: { id: string; pinned: boolean }) => contentService.setPinned(v.id, v.pinned));

export const useDuplicateContent = () =>
  useContentMutation((id: string) => contentService.duplicate(id));

export const useDeleteContent = () =>
  useContentMutation((id: string) => contentService.remove(id));

/* ---------- One piece and its replies ---------- */

export const useContentInsights = (id: string, enabled: boolean) =>
  useQuery({ queryKey: contentKeys.insights(id), queryFn: () => contentService.insights(id), enabled });

export const useReplies = (contentId: string, limit: number, sort: ReplySort, enabled = true) =>
  useQuery({
    queryKey: contentKeys.replies(contentId, limit, sort),
    queryFn: () => replyService.list(contentId, limit, sort),
    placeholderData: keepPreviousData,
    enabled,
  });

export const usePostReply = () =>
  useContentMutation((v: { contentId: string; body: string; imageUrl?: string }) => replyService.post(v.contentId, v.body, v.imageUrl));
export const useRespondToReply = () => useContentMutation((v: { replyId: string; body: string }) => replyService.respond(v.replyId, v.body));
export const usePinReply = () => useContentMutation((v: { id: string; pinned: boolean }) => replyService.pin(v.id, v.pinned));
export const useRemoveReply = () =>
  useContentMutation((v: { id: string; reason?: RemoveReason; warn?: boolean }) => replyService.remove(v.id, { reason: v.reason, warn: v.warn }));
export const useRestoreReply = () => useContentMutation((v: RemovedReply) => replyService.restore(v));
export const useWarnMember = () => useContentMutation((v: { id: string; reason: RemoveReason }) => replyService.warn(v.id, v.reason));
export const useKeepReply = () => useContentMutation((id: string) => replyService.keep(id));
