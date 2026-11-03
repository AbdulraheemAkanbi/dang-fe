import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { contentService } from "../api/content.service";
import type { ContentFilters, ContentInput, PublishMode } from "../types";

export const contentKeys = {
  all: ["content"] as const,
  stats: () => [...contentKeys.all, "stats"] as const,
  list: (f: ContentFilters) => [...contentKeys.all, "list", f] as const,
  item: (id: string) => [...contentKeys.all, "item", id] as const,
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
