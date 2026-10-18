import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lifestyleService } from "../api/lifestyle.service";
import type { Drop, DropFilters, DropInput, FeedbackFilters, TesterFilters } from "../types";

export const lifestyleKeys = {
  all: ["lifestyle"] as const,
  stats: () => [...lifestyleKeys.all, "stats"] as const,
  drops: (f: DropFilters) => [...lifestyleKeys.all, "drops", f] as const,
  drop: (id: string) => [...lifestyleKeys.all, "drop", id] as const,
  testers: (f: TesterFilters) => [...lifestyleKeys.all, "testers", f] as const,
  feedback: (f: FeedbackFilters) => [...lifestyleKeys.all, "feedback", f] as const,
};

export function useLifestyleStats() {
  return useQuery({ queryKey: lifestyleKeys.stats(), queryFn: () => lifestyleService.getStats() });
}

export function useDrops(f: DropFilters) {
  return useQuery({
    queryKey: lifestyleKeys.drops(f),
    queryFn: () => lifestyleService.listDrops(f),
    placeholderData: keepPreviousData,
  });
}

/** `preview` (e.g. the clicked table row) renders immediately while the full record loads. */
export function useDrop(id: string | null, preview?: Drop) {
  return useQuery({
    queryKey: lifestyleKeys.drop(id ?? ""),
    queryFn: () => lifestyleService.getDrop(id ?? ""),
    enabled: Boolean(id),
    placeholderData: preview,
  });
}

/** Drops, stats and the single-drop cache all change together, so invalidate the whole module. */
function useInvalidateLifestyle() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: lifestyleKeys.all });
}

export function useSaveDrop(id?: string) {
  const invalidate = useInvalidateLifestyle();
  return useMutation({
    mutationFn: (input: DropInput) =>
      id ? lifestyleService.updateDrop(id, input) : lifestyleService.createDrop(input),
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
    queryFn: () => lifestyleService.listTesters(f),
    placeholderData: keepPreviousData,
  });
}

export function useDecideTester() {
  const invalidate = useInvalidateLifestyle();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "selected" | "rejected" }) =>
      lifestyleService.decideTester(id, status),
    onSuccess: invalidate,
  });
}

export function useFeedback(f: FeedbackFilters) {
  return useQuery({
    queryKey: lifestyleKeys.feedback(f),
    queryFn: () => lifestyleService.listFeedback(f),
    placeholderData: keepPreviousData,
  });
}
