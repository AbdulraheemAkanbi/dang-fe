import { memberStore } from "@/features/members/data/mock";
import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import type { Paginated } from "@/types/common";
import { actionStore, badgeStore, challengeStore, ENGAGEMENT, milestoneStore } from "../data/mock";
import type {
  ActionFilters,
  ActionList,
  Badge,
  BadgeInput,
  Challenge,
  ChallengeFilters,
  ChallengeInput,
  ChallengeList,
  LeaderEntry,
  LeaderFilters,
  LeaderList,
  MemberRewards,
  PointAction,
  RewardsOverview,
  StreakMilestone,
} from "../types";

const delay = (ms = 300): Promise<void> => new Promise((r) => setTimeout(r, ms));
const TREND = { changePercent: 8.4, periodLabel: "vs last month" };
/** Manual point adjustments made this session (mock only). */
const adjustments = new Map<string, number>();

function paginate<T>(rows: T[], page: number, pageSize: number): Paginated<T> {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  return { items: rows.slice((current - 1) * pageSize, current * pageSize), page: current, pageSize, totalItems: rows.length, totalPages };
}

function hash(s: string): number {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100_003;
  return h;
}

/** Deterministic standings derived from the member store. */
function standings(): LeaderEntry[] {
  return memberStore
    .filter((m) => m.status !== "suspended")
    .map((m) => {
      const h = hash(m.id);
      return {
        memberId: m.id,
        name: m.name,
        username: m.username,
        avatarUrl: m.avatarUrl,
        plan: m.plan,
        status: m.status,
        rank: 0,
        movement: (h % 5) - 2 || 1,
        streakDays: 3 + (h % 40),
        badges: [badgeStore[h % badgeStore.length]!.emoji, badgeStore[(h + 1) % badgeStore.length]!.emoji],
        points: 1200 + ((h * 37) % 44_000) + (adjustments.get(m.id) ?? 0),
      };
    })
    .sort((a, b) => b.points - a.points)
    .map((e, i) => ({ ...e, rank: i + 1 }));
}

function isActive(c: Challenge): boolean {
  return c.status === "active";
}

export const rewardsService = {
  async overview(range: { from: string; to: string }): Promise<RewardsOverview> {
    if (!isMockMode) return apiRequest<RewardsOverview>("/rewards/overview", { query: range });
    await delay();
    const board = standings();
    return {
      totalPoints: { value: board.reduce((s, e) => s + e.points, 0), trend: TREND },
      activeChallenges: { value: challengeStore.filter(isActive).length, trend: TREND },
      badgesCreated: { value: badgeStore.length, trend: TREND },
      membersEngaged: { value: board.filter((e) => e.status === "active").length, trend: TREND },
      engagement: ENGAGEMENT,
      quickStats: [
        { id: "completion", label: "Challenge Completion", value: Math.round(challengeStore.reduce((s, c) => s + (c.participants * c.completion) / 100, 0)), change: 20 },
        { id: "streak", label: "Members on a Streak", value: board.filter((e) => e.streakDays >= 7).length, change: 20 },
        { id: "badges", label: "New Badges Earned", value: badgeStore.reduce((s, b) => s + b.earnedBy, 0), change: 20 },
        { id: "bonus", label: "Daily Action Bonus Claims", value: 852, change: 20 },
      ],
      topChallenges: [...challengeStore].filter(isActive).sort((a, b) => b.participants - a.participants).slice(0, 4),
      topMembers: board.slice(0, 3),
      you: { rank: 20, of: board.length, points: board[19]?.points ?? 0 },
      updatedAt: new Date().toISOString(),
    };
  },

  async listActions(f: ActionFilters): Promise<ActionList> {
    if (!isMockMode) return apiRequest<ActionList>("/rewards/actions", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const rows = actionStore
      .filter((a) => !q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q) || a.category.includes(q))
      .sort((a, b) => (f.sort === "points" ? b.points - a.points : f.sort === "name" ? a.name.localeCompare(b.name) : b.id.localeCompare(a.id, undefined, { numeric: true })));
    return paginate(rows.map((a) => ({ ...a })), f.page, f.pageSize);
  },

  async saveAction(input: Omit<PointAction, "id">, id?: string): Promise<PointAction> {
    if (!isMockMode)
      return apiRequest<PointAction>(id ? `/rewards/actions/${id}` : "/rewards/actions", { method: id ? "PATCH" : "POST", body: input });
    await delay(400);
    if (id) {
      const i = actionStore.findIndex((a) => a.id === id);
      if (i < 0) throw new ApiError(404, "Action not found");
      actionStore[i] = { ...input, id };
      return actionStore[i]!;
    }
    const created = { ...input, id: `act${Date.now()}` };
    actionStore.push(created);
    return created;
  },

  async patchAction(id: string, patch: Partial<PointAction>): Promise<PointAction> {
    if (!isMockMode) return apiRequest<PointAction>(`/rewards/actions/${id}`, { method: "PATCH", body: patch });
    await delay(200);
    const a = actionStore.find((x) => x.id === id);
    if (!a) throw new ApiError(404, "Action not found");
    Object.assign(a, patch);
    return { ...a };
  },

  async deleteAction(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/rewards/actions/${id}`, { method: "DELETE" });
    await delay(250);
    const i = actionStore.findIndex((a) => a.id === id);
    if (i >= 0) actionStore.splice(i, 1);
  },

  async listChallenges(f: ChallengeFilters): Promise<ChallengeList> {
    if (!isMockMode) return apiRequest<ChallengeList>("/rewards/challenges", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const rows = challengeStore
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
      .sort((a, b) =>
        f.sort === "participants" ? b.participants - a.participants : f.sort === "oldest" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt)
      );
    return paginate(rows.map((c) => ({ ...c })), f.page, f.pageSize);
  },

  async saveChallenge(input: ChallengeInput, id?: string): Promise<Challenge> {
    if (!isMockMode)
      return apiRequest<Challenge>(id ? `/rewards/challenges/${id}` : "/rewards/challenges", { method: id ? "PATCH" : "POST", body: input });
    await delay(450);
    if (id) {
      const c = challengeStore.find((x) => x.id === id);
      if (!c) throw new ApiError(404, "Challenge not found");
      Object.assign(c, input);
      return { ...c };
    }
    const created: Challenge = { ...input, id: createId(), participants: 0, completion: 0 };
    challengeStore.unshift(created);
    return created;
  },

  async endChallenge(id: string): Promise<Challenge> {
    if (!isMockMode) return apiRequest<Challenge>(`/rewards/challenges/${id}/end`, { method: "POST" });
    await delay(350);
    const c = challengeStore.find((x) => x.id === id);
    if (!c) throw new ApiError(404, "Challenge not found");
    c.status = "ended";
    c.endsAt = new Date().toISOString();
    return { ...c };
  },

  async badges(): Promise<{ badges: Badge[]; milestones: StreakMilestone[] }> {
    if (!isMockMode) return apiRequest("/rewards/badges");
    await delay(250);
    return { badges: badgeStore.map((b) => ({ ...b })), milestones: milestoneStore.map((m) => ({ ...m })) };
  },

  async createBadge(input: BadgeInput): Promise<Badge> {
    if (!isMockMode) return apiRequest<Badge>("/rewards/badges", { method: "POST", body: input });
    await delay(400);
    if (badgeStore.some((b) => b.name.toLowerCase() === input.name.trim().toLowerCase())) throw new ApiError(409, "A badge with this name already exists.");
    const created: Badge = { ...input, id: createId(), earnedBy: 0 };
    badgeStore.push(created);
    return created;
  },

  async updateMilestone(id: string, points: number): Promise<StreakMilestone> {
    if (!isMockMode) return apiRequest<StreakMilestone>(`/rewards/milestones/${id}`, { method: "PATCH", body: { points } });
    await delay(250);
    const m = milestoneStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Milestone not found");
    m.points = points;
    return { ...m };
  },

  async leaderboard(f: LeaderFilters): Promise<LeaderList> {
    if (!isMockMode) return apiRequest<LeaderList>("/rewards/leaderboard", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const rows = standings()
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.username.toLowerCase().includes(q))
      .sort((a, b) =>
        f.sort === "streak" ? b.streakDays - a.streakDays : f.sort === "movement" ? b.movement - a.movement : f.sort === "points" ? b.points - a.points : a.rank - b.rank
      );
    return paginate(rows, f.page, f.pageSize);
  },

  /** Admin adjustment: adds (or removes, if negative) points for a member. */
  async adjustPoints(memberId: string, delta: number): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/rewards/members/${memberId}/adjust`, { method: "POST", body: { delta } });
    await delay(300);
    adjustments.set(memberId, (adjustments.get(memberId) ?? 0) + delta);
  },

  async memberRewards(memberId: string): Promise<MemberRewards> {
    if (!isMockMode) return apiRequest<MemberRewards>(`/rewards/members/${memberId}`);
    await delay(250);
    const entry = standings().find((e) => e.memberId === memberId);
    const h = hash(memberId);
    const total = entry?.points ?? 0;
    const sources: MemberRewards["history"][number]["source"][] = ["Challenge", "Daily Action", "Points Rule", "Badge", "Streak"];
    const activities = ["Completed challenge", "Daily check-in", "Posted a comment", "Earned a badge", "7-day streak bonus"];
    const contexts = ["The Bloom Pledge", "Daily 3-action bonus", "Community", "Conversation Queen", "Silver Streak"];
    const pts = [50, 10, 5, 420, 50];
    let balance = total;
    return {
      rank: entry?.rank ?? 0,
      totalPoints: total,
      currentStreak: entry?.streakDays ?? 0,
      challengesCompleted: 2 + (h % 12),
      badges: badgeStore.filter((_, i) => (h + i) % 3 !== 0),
      participation: challengeStore
        .filter(isActive)
        .slice(0, 4)
        .map((c, i) => ({ id: c.id, title: c.title, members: c.participants, progress: [80, 54, 76, 36][i] ?? 40, coverUrl: c.coverUrl })),
      history: Array.from({ length: 24 }, (_, i) => {
        const k = (i + h) % 5;
        const item = {
          id: `ph${i}`,
          date: new Date(Date.now() - i * 0.7 * 86_400_000).toISOString(),
          activity: activities[k]!,
          context: contexts[k]!,
          balance,
          source: sources[k]!,
          points: pts[k]!,
        };
        balance -= item.points;
        return item;
      }),
    };
  },
};

