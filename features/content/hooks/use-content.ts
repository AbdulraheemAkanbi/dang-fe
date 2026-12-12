import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { contentService, replyService } from "@/services/content.service";
import { AUDIENCE } from "../data/mock";
import type { ContentAccess, ContentFilters, ContentInput, PublishMode, RemoveReason, Reply, ReplySort } from "../types";

export const contentKeys = {
  all: ["content"] as const,
  stats: () => [...contentKeys.all, "stats"] as const,
  list: (f: ContentFilters) => [...contentKeys.all, "list", f] as const,
  item: (id: string) => [...contentKeys.all, "item", id] as const,
  insights: (id: string) => [...contentKeys.all, "insights", id] as const,
  replies: (id: string, limit: number, sort: ReplySort) => [...contentKeys.all, "replies", id, limit, sort] as const,
  audience: () => [...contentKeys.all, "audience"] as const,
};

/** Members each access option reaches, from `GET /admin/content/audience` (design numbers until it loads). */
export function useAudience(): Record<ContentAccess, number> {
  const { data } = useQuery({ queryKey: contentKeys.audience(), queryFn: ({ signal }) => contentService.audience(signal), staleTime: 5 * 60_000 });
  return { ...AUDIENCE, ...data };
}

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

export const usePostReply = () => useContentMutation((v: { contentId: string; body: string }) => replyService.post(v.contentId, v.body));
export const useRespondToReply = () =>
  useContentMutation((v: { contentId: string; replyId: string; body: string }) => replyService.respond(v.contentId, v.replyId, v.body));
export const usePinReply = () => useContentMutation((v: { reply: Reply; pinned: boolean }) => replyService.pin(v.reply.contentId, v.reply.id, v.pinned));
export const useRemoveReply = () =>
  useContentMutation((v: { reply: Reply; reason?: RemoveReason; warn?: boolean }) => replyService.remove(v.reply, { reason: v.reason, warn: v.warn }));
export const useWarnMember = () => useContentMutation((v: { reply: Reply; reason: string }) => replyService.warn(v.reply, v.reason));
export const useKeepReply = () => useContentMutation((reply: Reply) => replyService.keep(reply));
