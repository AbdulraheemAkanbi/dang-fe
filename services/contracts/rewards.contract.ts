import { z } from "zod";
import type { PlanId } from "@/features/members/types";
import type {
  ActionList,
  Badge,
  BadgeCriterion,
  Challenge,
  ChallengeList,
  ChallengeStatus,
  HistoryList,
  HistorySource,
  LeaderEntry,
  LeaderList,
  LimitPeriod,
  MemberRewards,
  PointAction,
  PointsHistoryItem,
  Rarity,
  RewardsOverview,
  RewardTier,
  StreakMilestone,
  Trigger,
} from "@/features/rewards/types";
import { at, body, bool, countsOf, facet, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/rewards/*`. Swagger documents the request bodies but no responses, so each
 * one is read with tolerant normalisers into the Rewards screens' types. Tighten these once real
 * payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();
const up = (v: string | undefined) => (v ?? "").toUpperCase();
const pct = (v: number | undefined) => Math.max(0, Math.min(100, Math.round(v === undefined ? 0 : v <= 1 && v > 0 ? v * 100 : v)));

export const TIER_CODE: Record<RewardTier, "FREE" | "BABY" | "BOSS" | "LEADER" | "INNER_CIRCLE"> = { free: "FREE", baby: "BABY", boss: "BOSS", leader: "LEADER", inner_circle: "INNER_CIRCLE" };
export const tierOf = (v: string | undefined): RewardTier => (({ BABY: "baby", BOSS: "boss", LEADER: "leader", INNER_CIRCLE: "inner_circle" }) as Record<string, RewardTier>)[up(v)] ?? "free";
const planOf = (v: string | undefined): PlanId => (({ BABY: "baby", BOSS: "boss", LEADER: "leader", INNER_CIRCLE: "leader" }) as Record<string, PlanId>)[up(v)] ?? "free";

export const PERIOD_CODE: Record<LimitPeriod, "NONE" | "DAY" | "WEEK" | "MONTH" | "EVER"> = { none: "NONE", day: "DAY", week: "WEEK", month: "MONTH", ever: "EVER" };
const periodOf = (v: string | undefined): LimitPeriod => (({ DAY: "day", WEEK: "week", MONTH: "month", EVER: "ever" }) as Record<string, LimitPeriod>)[up(v)] ?? "none";

export const RARITY_CODE: Record<Rarity, string> = { common: "COMMON", uncommon: "UNCOMMON", rare: "RARE", epic: "EPIC", legendary: "LEGENDARY" };
const rarityOf = (v: string | undefined): Rarity => (({ UNCOMMON: "uncommon", RARE: "rare", EPIC: "epic", LEGENDARY: "legendary" }) as Record<string, Rarity>)[up(v)] ?? "common";
const TINT_OF: Record<Rarity, Badge["tint"]> = { common: "green", uncommon: "blue", rare: "violet", epic: "pink", legendary: "amber" };

export const CRITERION_CODE = (c: BadgeCriterion) => c.toUpperCase();
const criterionOf = (v: string | undefined): BadgeCriterion => (v ? (v.toLowerCase() as BadgeCriterion) : "manual");

/* ---------------------------------------------------------------- Point rules */

const TRIGGER_LABEL: Record<string, string> = {
  DAILY_CHECK_IN: "Daily check-in",
  POST_PUBLISHED: "Publishes a post",
  REPLY_PUBLISHED: "Replies to a post",
  REACTION_GIVEN: "Reacts to a post",
  SPACE_JOINED: "Joins a space",
  LESSON_COMPLETED: "Finishes a lesson",
  COURSE_COMPLETED: "Finishes a course",
  PRAYER_READ: "Reads the prayer",
  LIVE_ROOM_JOINED: "Joins a live room",
  REACTION_RECEIVED: "Gets a reaction",
  FOLLOWER_GAINED: "Gains a follower",
  EVENT_ATTENDED: "Attends an event",
};
export const triggerLabel = (code: string) => TRIGGER_LABEL[up(code)] ?? code.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export const triggersSchema = z.unknown().transform((v): Trigger[] =>
  rows(v, "items", "data", "triggers").map((t) => {
    const code = typeof t === "string" ? t : (str(t, "code", "trigger", "key", "value") ?? "");
    return { code, label: (typeof t === "string" ? undefined : str(t, "label", "name")) ?? triggerLabel(code), live: (typeof t === "string" ? undefined : bool(t, "live", "isLive", "available", "enabled")) ?? true };
  })
);

export function toAction(v: unknown): PointAction {
  const o = body(v);
  return {
    id: str(o, "id") ?? "",
    name: str(o, "name") ?? "",
    description: str(o, "description") ?? "",
    category: str(o, "category") ?? "",
    trigger: str(o, "trigger") ?? "",
    points: num(o, "points") ?? 0,
    limitPeriod: periodOf(str(o, "limitPeriod")),
    limitCount: num(o, "limitCount") ?? 1,
    minTier: tierOf(str(o, "minTier")),
    revokeIfRemoved: bool(o, "revokeIfRemoved") ?? false,
    dailyTask: bool(o, "dailyTask") ?? false,
    active: up(str(o, "status")) !== "INACTIVE",
    awarded: num(o, "awarded", "awardedCount", "timesAwarded", "_count.awards") ?? 0,
  };
}

export const actionSchema = z.unknown().transform((v) => toAction(v));
export const actionListSchema = z.unknown().transform((v): ActionList => {
  const items = rows(v, "items", "data").map(toAction);
  return { items, ...pageInfo(v, items.length) };
});

/* ---------------------------------------------------------------- Challenges */

function challengeStatus(o: unknown): ChallengeStatus {
  const s = up(str(o, "status", "state"));
  if (s === "DRAFT") return "draft";
  if (s === "ENDED" || s === "COMPLETED" || s === "CLOSED") return "ended";
  if (s === "ACTIVE" || s === "LIVE") return "active";
  if (s === "UPCOMING" || s === "SCHEDULED" || s === "PUBLISHED") {
    const start = Date.parse(str(o, "startsAt") ?? "");
    const end = Date.parse(str(o, "endsAt") ?? "");
    const now = Date.now();
    if (Number.isFinite(end) && end < now) return "ended";
    return Number.isFinite(start) && start <= now ? "active" : "upcoming";
  }
  return "upcoming";
}

export function toChallenge(v: unknown): Challenge {
  const o = body(v);
  const reward = at(o, "reward");
  return {
    id: str(o, "id") ?? "",
    title: str(o, "title") ?? "",
    subtitle: str(o, "subtitle") ?? "",
    description: str(o, "description") ?? "",
    category: str(o, "category") ?? "",
    coverUrl: str(o, "coverUrl", "cover.url", "coverImageUrl"),
    startsAt: iso(o, "startsAt"),
    endsAt: iso(o, "endsAt"),
    points: num(o, "rewardPoints", "reward.points", "points") ?? 0,
    status: challengeStatus(o),
    participants: num(o, "participants", "participantCount", "joined", "_count.participants") ?? 0,
    completion: pct(num(o, "completionRate", "completion", "completionPercent")),
    allowLateJoiners: bool(o, "allowLateJoiners") ?? true,
    goals: rows(o, "goals").map((g) => ({ actionId: str(g, "actionId", "action.id", "pointActionId") ?? "", actionName: str(g, "action.name", "actionName", "name"), target: num(g, "target") ?? 1 })),
    oncePerDay: bool(o, "onePerDayPerAction") ?? false,
    publicProgress: bool(o, "showProgressPublicly") ?? true,
    badgeId: str(o, "rewardBadgeId", "rewardBadge.id", "reward.badgeId") ?? (isObj(reward) ? (str(reward, "badge.id") ?? null) : null),
  };
}

export const challengeSchema = z.unknown().transform((v) => toChallenge(v));
export const challengeListSchema = z.unknown().transform((v): ChallengeList => {
  const items = rows(v, "items", "data").map(toChallenge);
  const tabs = countsOf(facet(v, "tabCounts", "tabs", "counts"));
  return { items, ...pageInfo(v, items.length), counts: { all: tabs.all ?? 0, draft: tabs.draft ?? 0, upcoming: tabs.upcoming ?? 0, active: tabs.active ?? 0, ended: tabs.ended ?? 0 } };
});

/* ---------------------------------------------------------------- Badges and streaks */

export function toBadge(v: unknown): Badge {
  const o = body(v);
  const rarity = rarityOf(str(o, "rarity"));
  return {
    id: str(o, "id") ?? "",
    emoji: str(o, "emoji") ?? "🏅",
    imageUrl: str(o, "imageUrl", "image.url"),
    name: str(o, "name") ?? "",
    rarity,
    description: str(o, "description") ?? "",
    criterion: criterionOf(str(o, "criterion")),
    threshold: num(o, "threshold") ?? null,
    points: num(o, "rewardPoints", "points") ?? 0,
    earnedBy: num(o, "earnedBy", "earnedCount", "earned", "membersEarned", "_count.awards") ?? 0,
    active: up(str(o, "status")) !== "INACTIVE",
    tint: TINT_OF[rarity],
  };
}

export const badgeSchema = z.unknown().transform((v) => toBadge(v));
export const badgeListSchema = z.unknown().transform((v) => rows(v, "items", "data", "badges").map(toBadge));

export const milestoneListSchema = z.unknown().transform((v): StreakMilestone[] =>
  rows(v, "items", "data", "milestones")
    .map((m) => ({
      id: str(m, "id") ?? "",
      days: num(m, "days") ?? 0,
      name: str(m, "name") ?? "",
      emoji: str(m, "emoji") ?? "🔥",
      points: num(m, "rewardPoints", "points") ?? 0,
      active: up(str(m, "status")) !== "INACTIVE",
      reached: num(m, "reached", "reachedCount", "members") ?? 0,
    }))
    .sort((a, b) => a.days - b.days)
);

/* ---------------------------------------------------------------- Leaderboard */

export function toLeader(v: unknown, i = 0): LeaderEntry {
  const m = at(v, "member") ?? at(v, "user") ?? v;
  const status = (str(m, "status") ?? str(v, "status") ?? "active").toLowerCase();
  const name = str(m, "displayName", "name") ?? "Member";
  return {
    memberId: str(m, "id", "userId") ?? str(v, "userId", "memberId") ?? `${i}`,
    name,
    username: (str(m, "username", "handle") ?? "").replace(/^@/, ""),
    avatarUrl: str(m, "avatarUrl", "photoUrl"),
    plan: planOf(str(v, "tier", "plan") ?? str(m, "tier", "plan")),
    status: status === "suspended" || status === "banned" ? "suspended" : status === "inactive" ? "inactive" : "active",
    rank: num(v, "position", "rank") ?? i + 1,
    movement: num(v, "movement", "change", "delta") ?? 0,
    streakDays: num(v, "streak", "streakDays", "currentStreak") ?? 0,
    badges: rows(v, "badges").map((b) => (typeof b === "string" ? b : (str(b, "emoji") ?? "🏅"))),
    points: num(v, "points", "totalPoints") ?? 0,
  };
}

export const leaderListSchema = z.unknown().transform((v): LeaderList => {
  const items = rows(v, "items", "data").map((r, i) => toLeader(r, i));
  return { items, ...pageInfo(v, items.length) };
});

/* ---------------------------------------------------------------- Overview */

const trendOf = (o: unknown, key: string, label: string) => {
  const node = at(o, key);
  return { value: num(o, key) ?? 0, trend: { changePercent: (isObj(node) ? num(node, "changePercent", "change", "delta") : undefined) ?? num(o, `${key}Change`) ?? 0, periodLabel: label } };
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const overviewSchema = z.unknown().transform((v): RewardsOverview => {
  const o = body(v);
  const stats = at(o, "stats") ?? o;
  const label = str(o, "periodLabel") ?? "vs last month";
  const engagement = rows(o, "engagementTrend", "engagement", "trend").map((p, i) => {
    const m = str(p, "month", "label", "period") ?? "";
    const active = num(p, "active", "activeMembers", "activePercent") ?? 0;
    const inactive = num(p, "inactive", "inactiveMembers", "inactivePercent");
    const total = num(p, "total", "members");
    return {
      label: /^\d{4}-\d{2}/.test(m) ? (MONTHS[Number(m.slice(5, 7)) - 1] ?? m) : m || `${i + 1}`,
      active,
      inactive: inactive ?? (total !== undefined ? Math.max(0, total - active) : 0),
    };
  });
  const quick = at(o, "quickStats");
  const QUICK: [string, string, string[]][] = [
    ["completion", "Challenge completion rate", ["challengeCompletionRate", "completionRate"]],
    ["streak", "Average streak", ["averageStreak", "avgStreak"]],
    ["badges", "Badges earned", ["badgesEarned", "badgesAwarded"]],
    ["bonus", "Daily bonus claimed", ["dailyBonusClaimed", "dailyTasksCompleted", "bonusClaimed"]],
  ];
  const quickStats = Array.isArray(quick)
    ? quick.map((q, i) => ({ id: str(q, "id", "key") ?? `${i}`, label: str(q, "label", "name") ?? "", value: num(q, "value", "count") ?? 0, change: num(q, "change", "changePercent") ?? 0 }))
    : QUICK.flatMap(([id, l, keys]) => {
        const k = keys.find((x) => at(quick ?? o, x) !== undefined);
        if (!k) return [];
        const node = at(quick ?? o, k);
        return [{ id, label: l, value: num(quick ?? o, k) ?? 0, change: (isObj(node) ? num(node, "change", "changePercent") : undefined) ?? 0 }];
      });
  const you = at(o, "yourPosition") ?? at(o, "you") ?? at(o, "me");
  return {
    totalPoints: trendOf(stats, "pointsAwarded", label).value ? trendOf(stats, "pointsAwarded", label) : trendOf(stats, "totalPointsAwarded", label),
    activeChallenges: trendOf(stats, "activeChallenges", label),
    badgesCreated: trendOf(stats, "badgesCreated", label).value ? trendOf(stats, "badgesCreated", label) : trendOf(stats, "badges", label),
    membersEngaged: trendOf(stats, "membersEngaged", label).value ? trendOf(stats, "membersEngaged", label) : trendOf(stats, "engagedMembers", label),
    engagement,
    quickStats,
    topChallenges: rows(o, "topChallenges").map(toChallenge),
    topMembers: rows(o, "topMembersThisMonth", "topMembers").map((m, i) => toLeader(m, i)),
    // `yourPosition` is null when the signed-in admin has no points.
    you: isObj(you) ? { rank: num(you, "rank", "position") ?? 0, of: num(you, "totalRanked", "of", "total") ?? 0, points: num(you, "points") ?? 0 } : undefined,
    updatedAt: str(o, "updatedAt", "generatedAt"),
  };
});

/* ---------------------------------------------------------------- Member */

const SOURCE_OF: Record<string, HistorySource> = {
  ACTION: "action",
  CHALLENGE: "challenge",
  BADGE: "badge",
  STREAK: "streak",
  ADJUSTMENT: "adjustment",
  REVERSAL: "reversal",
  DAILY_TASKS: "daily_tasks",
  PURCHASE: "purchase",
};

export const memberRewardsSchema = z.unknown().transform((v): MemberRewards => {
  const o = body(v);
  return {
    rank: num(o, "rank", "position") ?? null,
    totalPoints: num(o, "points", "totalPoints", "balance") ?? 0,
    currentStreak: num(o, "streak", "currentStreak", "streak.current") ?? 0,
    challengesCompleted: num(o, "challengesCompleted", "challenges.completed") ?? rows(o, "challenges").filter((c) => bool(c, "completed") || str(c, "completedAt")).length,
    badges: rows(o, "badges").map((b) => toBadge(at(b, "badge") ?? b)),
    participation: rows(o, "challenges", "participation").map((c) => {
      const ch = at(c, "challenge") ?? c;
      return {
        id: str(ch, "id") ?? "",
        title: str(ch, "title") ?? "",
        members: num(ch, "participants", "participantCount") ?? 0,
        progress: pct(num(c, "progress", "progressPercent")),
        coverUrl: str(ch, "coverUrl"),
      };
    }),
  };
});

export function toHistory(v: unknown, i = 0): PointsHistoryItem {
  return {
    id: str(v, "id") ?? `${i}`,
    date: iso(v, "createdAt", "date", "at"),
    activity: str(v, "activity", "label", "description", "reason") ?? "",
    context: str(v, "context", "challenge.title", "action.name", "badge.name") ?? "—",
    balance: num(v, "balanceAfter", "balance") ?? null,
    source: SOURCE_OF[up(str(v, "source"))] ?? "action",
    points: num(v, "points", "delta", "amount") ?? 0,
  };
}

export const historySchema = z.unknown().transform((v): HistoryList => {
  const items = rows(v, "items", "data").map(toHistory);
  return { items, ...pageInfo(v, items.length) };
});

/**
 * `GET /public/leaderboard` (no sign-in): `{ period, month, leaders: [{ rank, displayName, avatarUrl, points }] }`.
 * Members who only show their profile to followers come back as "First L." without a photo.
 */
export const publicLeadersSchema = z.unknown().transform((raw): { month?: string; leaders: LeaderEntry[] } => {
  const v = body(raw);
  const leaders = rows(at(v, "leaders") ?? at(v, "items") ?? []).map(
    (l, i): LeaderEntry => ({
      memberId: str(l, "userId", "id") ?? `leader-${i + 1}`,
      name: str(l, "displayName", "name") ?? "Member",
      username: "",
      avatarUrl: str(l, "avatarUrl"),
      plan: "free",
      status: "active",
      rank: num(l, "rank") ?? i + 1,
      movement: 0,
      streakDays: 0,
      badges: [],
      points: num(l, "points") ?? 0,
    })
  );
  return { month: str(v, "month"), leaders: leaders.sort((a, b) => a.rank - b.rank) };
});
