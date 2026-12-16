import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { saveFile } from "@/features/settings/components/audit-shared";
import { rewardsService } from "@/services/rewards.service";
import type { ActionFilters, BadgeInput, ChallengeFilters, ChallengeInput, HistorySource, LeaderFilters, PointActionInput } from "../types";

export const rewardKeys = {
  all: ["rewards"] as const,
  overview: () => [...rewardKeys.all, "overview"] as const,
  triggers: () => [...rewardKeys.all, "triggers"] as const,
  actions: (f: ActionFilters) => [...rewardKeys.all, "actions", f] as const,
  allActions: () => [...rewardKeys.all, "actions", "all"] as const,
  challenges: (f: ChallengeFilters) => [...rewardKeys.all, "challenges", f] as const,
  badges: () => [...rewardKeys.all, "badges"] as const,
  milestones: () => [...rewardKeys.all, "milestones"] as const,
  leaderboard: (f: LeaderFilters) => [...rewardKeys.all, "leaderboard", f] as const,
  publicLeaders: (month: string) => [...rewardKeys.all, "public-leaders", month] as const,
  member: (id: string) => [...rewardKeys.all, "member", id] as const,
  history: (id: string, f: object) => [...rewardKeys.all, "member", id, "history", f] as const,
};

/** The API has no date range for the overview. */
export function useRewardsOverview() {
  return useQuery({ queryKey: rewardKeys.overview(), queryFn: rewardsService.overview });
}
export function useTriggers() {
  return useQuery({ queryKey: rewardKeys.triggers(), queryFn: rewardsService.triggers, staleTime: 10 * 60_000 });
}
export function useActions(f: ActionFilters) {
  return useQuery({ queryKey: rewardKeys.actions(f), queryFn: () => rewardsService.listActions(f), placeholderData: keepPreviousData });
}
/** Every point rule, for the challenge goal picker. */
export function useAllActions(enabled = true) {
  return useQuery({ queryKey: rewardKeys.allActions(), queryFn: () => rewardsService.listActions({ search: "", sort: "name", page: 1, pageSize: 100 }), enabled, staleTime: 60_000 });
}
export function useChallenges(f: ChallengeFilters) {
  return useQuery({ queryKey: rewardKeys.challenges(f), queryFn: () => rewardsService.listChallenges(f), placeholderData: keepPreviousData });
}
export function useBadges() {
  return useQuery({ queryKey: rewardKeys.badges(), queryFn: rewardsService.badges });
}
export function useMilestones() {
  return useQuery({ queryKey: rewardKeys.milestones(), queryFn: rewardsService.milestones });
}
export function useLeaderboard(f: LeaderFilters) {
  return useQuery({ queryKey: rewardKeys.leaderboard(f), queryFn: () => rewardsService.leaderboard(f), placeholderData: keepPreviousData });
}
export function useMemberRewards(memberId: string) {
  return useQuery({ queryKey: rewardKeys.member(memberId), queryFn: () => rewardsService.memberRewards(memberId) });
}
export function useMemberHistory(memberId: string, f: { page: number; pageSize: number; search: string; source?: HistorySource }) {
  return useQuery({ queryKey: rewardKeys.history(memberId, f), queryFn: () => rewardsService.memberHistory(memberId, f), placeholderData: keepPreviousData });
}

/** Rewards data is interlinked (overview, board, member stats), so refresh the whole module. */
function useRewardsMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: rewardKeys.all }) });
}

export const useSaveAction = () => useRewardsMutation(({ input, id }: { input: PointActionInput; id?: string }) => rewardsService.saveAction(input, id));
export const usePatchAction = () => useRewardsMutation(({ id, patch }: { id: string; patch: Partial<PointActionInput> }) => rewardsService.patchAction(id, patch));
export const useDeleteAction = () => useRewardsMutation((id: string) => rewardsService.deleteAction(id));
export const useSaveChallenge = () => useRewardsMutation(({ input, id }: { input: ChallengeInput; id?: string }) => rewardsService.saveChallenge(input, id));
export const usePublishChallenge = () => useRewardsMutation((id: string) => rewardsService.publishChallenge(id));
export const useEndChallenge = () => useRewardsMutation((id: string) => rewardsService.endChallenge(id));
export const useDeleteChallenge = () => useRewardsMutation((id: string) => rewardsService.deleteChallenge(id));
export const useSaveBadge = () => useRewardsMutation(({ input, id }: { input: BadgeInput; id?: string }) => rewardsService.saveBadge(input, id));
export const useSetBadgeActive = () => useRewardsMutation(({ id, active }: { id: string; active: boolean }) => rewardsService.setBadgeActive(id, active));
export const useDeleteBadge = () => useRewardsMutation((id: string) => rewardsService.deleteBadge(id));
export const useUpdateMilestone = () => useRewardsMutation(({ id, points }: { id: string; points: number }) => rewardsService.updateMilestone(id, { points }));
export const useAdjustPoints = () =>
  useRewardsMutation(({ memberId, delta, reason }: { memberId: string; delta: number; reason: string }) => rewardsService.adjustPoints(memberId, delta, reason));

/** Server CSVs, saved straight to disk. */
export const useExportActions = () => useMutation({ mutationFn: async () => saveFile(await rewardsService.exportActions(), "point-rules.csv") });
export const useExportLeaderboard = () =>
  useMutation({ mutationFn: async (f: { period: LeaderFilters["period"]; search: string }) => saveFile(await rewardsService.exportLeaderboard(f), `leaderboard-${f.period}.csv`) });

/** The public share page's top 3 for `month` (YYYY-MM). Works signed out. */
export const usePublicLeaders = (month: string) =>
  useQuery({ queryKey: rewardKeys.publicLeaders(month), queryFn: () => rewardsService.publicLeaders(month), retry: 1 });
