import type {
  ActionFilters,
  ActionList,
  Badge,
  BadgeInput,
  ChallengeFilters,
  ChallengeInput,
  ChallengeList,
  HistoryList,
  HistorySource,
  LeaderFilters,
  LeaderList,
  MemberRewards,
  PointActionInput,
  RewardsOverview,
  StreakMilestone,
  Trigger,
} from "@/features/rewards/types";
import { http } from "./core/http-client";
import {
  actionListSchema,
  actionSchema,
  badgeListSchema,
  badgeSchema,
  challengeListSchema,
  challengeSchema,
  CRITERION_CODE,
  historySchema,
  leaderListSchema,
  memberRewardsSchema,
  milestoneListSchema,
  overviewSchema,
  PERIOD_CODE,
  publicLeadersSchema,
  RARITY_CODE,
  TIER_CODE,
  triggersSchema,
} from "./contracts/rewards.contract";
import { uploadsService } from "./uploads.service";

/** `/admin/rewards/*`: point rules, challenges, badges, streaks, the leaderboard and members' points. */

const BASE = "/admin/rewards";
const enc = encodeURIComponent;

const actionBody = (a: Partial<PointActionInput>) => ({
  name: a.name?.trim(),
  description: a.description?.trim() || undefined,
  category: a.category?.trim(),
  trigger: a.trigger,
  points: a.points,
  limitPeriod: a.limitPeriod ? PERIOD_CODE[a.limitPeriod] : undefined,
  limitCount: a.limitPeriod && a.limitPeriod !== "none" ? (a.limitCount ?? 1) : undefined,
  minTier: a.minTier ? TIER_CODE[a.minTier] : undefined,
  revokeIfRemoved: a.revokeIfRemoved,
  dailyTask: a.dailyTask,
  status: a.active === undefined ? undefined : a.active ? "ACTIVE" : "INACTIVE",
});

const badgeBody = (b: Partial<BadgeInput>) => ({
  name: b.name?.trim(),
  description: b.description?.trim() || undefined,
  emoji: b.emoji?.trim(),
  rarity: b.rarity ? RARITY_CODE[b.rarity] : undefined,
  criterion: b.criterion ? CRITERION_CODE(b.criterion) : undefined,
  threshold: b.criterion && b.criterion !== "manual" ? (b.threshold ?? undefined) : undefined,
  rewardPoints: b.points,
  status: b.active === undefined ? undefined : b.active ? "ACTIVE" : "INACTIVE",
});

export const rewardsService = {
  /** No date range on the API. */
  overview: (): Promise<RewardsOverview> => http.get(`${BASE}/overview`, { schema: overviewSchema }),
  triggers: (): Promise<Trigger[]> => http.get(`${BASE}/triggers`, { schema: triggersSchema }),

  /* Point rules */
  listActions: (f: ActionFilters & { status?: "active" | "inactive"; category?: string }): Promise<ActionList> =>
    http.get(`${BASE}/point-actions`, {
      query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, status: f.status?.toUpperCase(), category: f.category },
      schema: actionListSchema,
    }),
  saveAction: (input: PointActionInput, id?: string) =>
    id ? http.patch(`${BASE}/point-actions/${enc(id)}`, { body: actionBody(input), schema: actionSchema }) : http.post(`${BASE}/point-actions`, { body: actionBody(input), schema: actionSchema }),
  patchAction: (id: string, patch: Partial<PointActionInput>) => http.patch(`${BASE}/point-actions/${enc(id)}`, { body: actionBody(patch), schema: actionSchema }),
  /** Rules a challenge counts can only be switched off. */
  deleteAction: (id: string) => http.delete(`${BASE}/point-actions/${enc(id)}`),
  exportActions: () => http.download(`${BASE}/point-actions/export`),

  /* Challenges */
  listChallenges: (f: ChallengeFilters): Promise<ChallengeList> =>
    http.get(`${BASE}/challenges`, { query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, tab: f.tab }, schema: challengeListSchema }),
  getChallenge: (id: string) => http.get(`${BASE}/challenges/${enc(id)}`, { schema: challengeSchema }),
  /** Goals can only change until someone joins; Editors can change wording and cover only. */
  async saveChallenge(input: ChallengeInput, id?: string) {
    const coverUploadId = input.cover ? await uploadsService.upload(input.cover, "CHALLENGE_COVER") : undefined;
    const common = {
      title: input.title.trim(),
      subtitle: input.subtitle.trim() || undefined,
      description: input.description.trim() || undefined,
      category: input.category.trim(),
      coverUploadId,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      allowLateJoiners: input.allowLateJoiners,
      onePerDayPerAction: input.oncePerDay,
      showProgressPublicly: input.publicProgress,
      rewardPoints: input.points,
      rewardBadgeId: input.badgeId ?? undefined,
      goals: input.goals.map((g) => ({ actionId: g.actionId, target: g.target })),
    };
    if (!id) return http.post(`${BASE}/challenges`, { body: { ...common, publish: input.publish }, schema: challengeSchema });
    const saved = await http.patch(`${BASE}/challenges/${enc(id)}`, { body: { ...common, removeCover: input.removeCover || undefined }, schema: challengeSchema });
    if (input.publish && saved.status === "draft") return http.post(`${BASE}/challenges/${enc(id)}/publish`, { schema: challengeSchema });
    return saved;
  },
  publishChallenge: (id: string) => http.post(`${BASE}/challenges/${enc(id)}/publish`, { schema: challengeSchema }),
  endChallenge: (id: string) => http.post(`${BASE}/challenges/${enc(id)}/end`, { schema: challengeSchema }),
  /** Only when nobody has joined. */
  deleteChallenge: (id: string) => http.delete(`${BASE}/challenges/${enc(id)}`),

  /* Badges */
  badges: (): Promise<Badge[]> => http.get(`${BASE}/badges`, { schema: badgeListSchema }),
  saveBadge: (input: BadgeInput, id?: string) =>
    id ? http.patch(`${BASE}/badges/${enc(id)}`, { body: badgeBody(input), schema: badgeSchema }) : http.post(`${BASE}/badges`, { body: badgeBody(input), schema: badgeSchema }),
  setBadgeActive: (id: string, active: boolean) => http.patch(`${BASE}/badges/${enc(id)}`, { body: { status: active ? "ACTIVE" : "INACTIVE" }, schema: badgeSchema }),
  /** Only when nobody has earned it; otherwise switch it off. */
  deleteBadge: (id: string) => http.delete(`${BASE}/badges/${enc(id)}`),
  awardBadge: (id: string, userId: string) => http.post(`${BASE}/badges/${enc(id)}/award`, { body: { userId } }),
  revokeBadge: (id: string, userId: string) => http.post(`${BASE}/badges/${enc(id)}/revoke`, { body: { userId } }),

  /* Streaks */
  milestones: (): Promise<StreakMilestone[]> => http.get(`${BASE}/streak-milestones`, { schema: milestoneListSchema }),
  updateMilestone: (id: string, patch: { points?: number; active?: boolean }) =>
    http.patch(`${BASE}/streak-milestones/${enc(id)}`, { body: { rewardPoints: patch.points, status: patch.active === undefined ? undefined : patch.active ? "ACTIVE" : "INACTIVE" } }),

  /* Leaderboard */
  leaderboard: (f: LeaderFilters & { tier?: string }): Promise<LeaderList> =>
    http.get(`${BASE}/leaderboard`, { query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, period: f.period, tier: f.tier }, schema: leaderListSchema }),
  /** The share page's top 3 for a calendar month (YYYY-MM, UTC). Public: no sign-in, no token sent. */
  publicLeaders: (month: string, limit = 3) =>
    http.get("/public/leaderboard", { query: { month, limit }, auth: false, schema: publicLeadersSchema }),

  exportLeaderboard: (f: { period: LeaderFilters["period"]; search: string }) =>
    http.download(`${BASE}/leaderboard/export`, { query: { period: f.period, q: f.search.trim() || undefined } }),

  /* Members */
  memberRewards: (id: string): Promise<MemberRewards> => http.get(`${BASE}/members/${enc(id)}`, { schema: memberRewardsSchema }),
  memberHistory: (id: string, f: { page: number; pageSize: number; search: string; source?: HistorySource }): Promise<HistoryList> =>
    http.get(`${BASE}/members/${enc(id)}/history`, { query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, source: f.source?.toUpperCase() }, schema: historySchema }),
  /** The member sees the reason. */
  adjustPoints: (id: string, points: number, reason: string) => http.post(`${BASE}/members/${enc(id)}/points`, { body: { points, reason: reason.trim() } }),
};
