import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { rewardsService } from "../api/rewards.service";
import type { ActionFilters, BadgeInput, ChallengeFilters, ChallengeInput, LeaderFilters, PointAction } from "../types";

export const rewardKeys = {
  all: ["rewards"] as const,
  overview: (from: string, to: string) => [...rewardKeys.all, "overview", from, to] as const,
  actions: (f: ActionFilters) => [...rewardKeys.all, "actions", f] as const,
  challenges: (f: ChallengeFilters) => [...rewardKeys.all, "challenges", f] as const,
  badges: () => [...rewardKeys.all, "badges"] as const,
  leaderboard: (f: LeaderFilters) => [...rewardKeys.all, "leaderboard", f] as const,
  member: (id: string) => [...rewardKeys.all, "member", id] as const,
};

export function useRewardsOverview(range: { from: string; to: string }) {
  return useQuery({ queryKey: rewardKeys.overview(range.from, range.to), queryFn: () => rewardsService.overview(range), placeholderData: keepPreviousData });
}
export function useActions(f: ActionFilters) {
  return useQuery({ queryKey: rewardKeys.actions(f), queryFn: () => rewardsService.listActions(f), placeholderData: keepPreviousData });
}
export function useChallenges(f: ChallengeFilters) {
  return useQuery({ queryKey: rewardKeys.challenges(f), queryFn: () => rewardsService.listChallenges(f), placeholderData: keepPreviousData });
}
export function useBadges() {
  return useQuery({ queryKey: rewardKeys.badges(), queryFn: () => rewardsService.badges() });
}
export function useLeaderboard(f: LeaderFilters) {
  return useQuery({ queryKey: rewardKeys.leaderboard(f), queryFn: () => rewardsService.leaderboard(f), placeholderData: keepPreviousData });
}
export function useMemberRewards(memberId: string) {
  return useQuery({ queryKey: rewardKeys.member(memberId), queryFn: () => rewardsService.memberRewards(memberId) });
}

/** Rewards data is interlinked (overview, board, member stats), so refresh the whole module. */
function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: rewardKeys.all });
}

export function useSaveAction() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ input, id }: { input: Omit<PointAction, "id">; id?: string }) => rewardsService.saveAction(input, id), onSuccess });
}
export function usePatchAction() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<PointAction> }) => rewardsService.patchAction(id, patch), onSuccess });
}
export function useDeleteAction() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (id: string) => rewardsService.deleteAction(id), onSuccess });
}
export function useSaveChallenge() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ input, id }: { input: ChallengeInput; id?: string }) => rewardsService.saveChallenge(input, id), onSuccess });
}
export function useEndChallenge() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (id: string) => rewardsService.endChallenge(id), onSuccess });
}
export function useCreateBadge() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (input: BadgeInput) => rewardsService.createBadge(input), onSuccess });
}
export function useUpdateMilestone() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, points }: { id: string; points: number }) => rewardsService.updateMilestone(id, points), onSuccess });
}
export function useAdjustPoints() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ memberId, delta }: { memberId: string; delta: number }) => rewardsService.adjustPoints(memberId, delta), onSuccess });
}
