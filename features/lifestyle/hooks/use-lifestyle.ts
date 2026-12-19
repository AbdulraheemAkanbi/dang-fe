import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lifestyleService } from "@/services/lifestyle.service";
import type { Drop, DropFilters, DropInput, Feedback, FeedbackFilters, Tester, TesterFilters } from "../types";

export const lifestyleKeys = {
  all: ["lifestyle"] as const,
  stats: () => [...lifestyleKeys.all, "stats"] as const,
  drops: (f: DropFilters) => [...lifestyleKeys.all, "drops", f] as const,
  categories: () => [...lifestyleKeys.all, "categories"] as const,
  drop: (id: string) => [...lifestyleKeys.all, "drop", id] as const,
  testers: (f: TesterFilters) => [...lifestyleKeys.all, "testers", f] as const,
  tester: (id: string) => [...lifestyleKeys.all, "tester", id] as const,
  feedback: (f: FeedbackFilters) => [...lifestyleKeys.all, "feedback", f] as const,
  feedbackItem: (id: string) => [...lifestyleKeys.all, "feedback-item", id] as const,
};

export function useLifestyleStats() {
  return useQuery({ queryKey: lifestyleKeys.stats(), queryFn: ({ signal }) => lifestyleService.stats(signal) });
}

export function useDrops(f: DropFilters) {
  return useQuery({
    queryKey: lifestyleKeys.drops(f),
    queryFn: ({ signal }) => lifestyleService.drops(f, signal),
    placeholderData: keepPreviousData,
  });
}

export function useDropCategories() {
  return useQuery({ queryKey: lifestyleKeys.categories(), queryFn: ({ signal }) => lifestyleService.dropCategories(signal) });
}

/** `preview` (e.g. the clicked table row) renders immediately while the full record loads. */
export function useDrop(id: string | null, preview?: Drop) {
  return useQuery({
    queryKey: lifestyleKeys.drop(id ?? ""),
    queryFn: ({ signal }) => lifestyleService.drop(id ?? "", signal),
    enabled: Boolean(id),
    placeholderData: preview,
  });
}

/** Drops, stats and the single-drop cache all change together, so invalidate the whole module. */
function useInvalidateLifestyle() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: lifestyleKeys.all });
}

export function useSaveDrop(drop?: Drop) {
  const invalidate = useInvalidateLifestyle();
  return useMutation({
    mutationFn: (input: DropInput) =>
      drop ? lifestyleService.updateDrop(drop.id, input, drop.status) : lifestyleService.createDrop(input),
    onSuccess: invalidate,
  });
}

export function useSetDropPublished() {
  const invalidate = useInvalidateLifestyle();
  return useMutation({
    mutationFn: ({ id, publish }: { id: string; publish: boolean }) =>
      publish ? lifestyleService.publishDrop(id) : lifestyleService.unpublishDrop(id),
    onSuccess: invalidate,
  });
}

export function useDeleteDrop() {
  const invalidate = useInvalidateLifestyle();
  return useMutation({ mutationFn: (id: string) => lifestyleService.deleteDrop(id), onSuccess: invalidate });
}

export function useTesters(f: TesterFilters) {
  return useQuery({
    queryKey: lifestyleKeys.testers(f),
    queryFn: ({ signal }) => lifestyleService.testers(f, signal),
    placeholderData: keepPreviousData,
  });
}

export function useTester(id: string | null, preview?: Tester) {
  return useQuery({
    queryKey: lifestyleKeys.tester(id ?? ""),
    queryFn: ({ signal }) => lifestyleService.tester(id ?? "", signal),
    enabled: Boolean(id),
    placeholderData: preview,
  });
}

export function useDecideTester() {
  const invalidate = useInvalidateLifestyle();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "selected" | "rejected" }) => lifestyleService.reviewTester(id, status),
    onSuccess: invalidate,
  });
}

export function useFeedback(f: FeedbackFilters) {
  return useQuery({
    queryKey: lifestyleKeys.feedback(f),
    queryFn: ({ signal }) => lifestyleService.feedback(f, signal),
    placeholderData: keepPreviousData,
  });
}

export function useFeedbackItem(id: string | null, preview?: Feedback) {
  return useQuery({
    queryKey: lifestyleKeys.feedbackItem(id ?? ""),
    queryFn: ({ signal }) => lifestyleService.feedbackItem(id ?? "", signal),
    enabled: Boolean(id),
    placeholderData: preview,
  });
}

export function useSetFeatured() {
  const invalidate = useInvalidateLifestyle();
  return useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) => lifestyleService.setFeatured(id, featured),
    onSuccess: invalidate,
  });
}
