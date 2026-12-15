import type { PlanId } from "@/features/members/types";
import type { Paginated, Trend } from "@/types/common";

/** The API's minimum tiers (`minTier`). */
export type RewardTier = "free" | "baby" | "boss" | "leader" | "inner_circle";

/** How often a point rule pays: per action (NONE), up to N a day/week/month, or N times ever. */
export type LimitPeriod = "none" | "day" | "week" | "month" | "ever";

/** A member activity a rule can reward (`/admin/rewards/triggers`). */
export interface Trigger {
  code: string;
  label: string;
  /** False when the app doesn't report this activity yet. */
  live: boolean;
}

export interface PointAction {
  id: string;
  name: string;
  description: string;
  /** Free text on the API; the design's four get coloured tags. */
  category: string;
  trigger: string;
  points: number;
  limitPeriod: LimitPeriod;
  limitCount: number;
  minTier: RewardTier;
  /** Points come back off if the post or reply is removed. */
  revokeIfRemoved: boolean;
  /** Can be picked for Today's three. */
  dailyTask: boolean;
  active: boolean;
  /** Times it has been awarded. */
  awarded: number;
}

export type PointActionInput = Omit<PointAction, "id" | "awarded">;

/** draft → upcoming → active → ended. */
export type ChallengeStatus = "draft" | "upcoming" | "active" | "ended";

export interface ChallengeGoal {
  actionId: string;
  actionName?: string;
  target: number;
}

export interface Challenge {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  coverUrl?: string;
  startsAt: string;
  endsAt: string;
  points: number;
  status: ChallengeStatus;
  participants: number;
  /** 0–100 of participants who finished. */
  completion: number;
  allowLateJoiners: boolean;
  goals: ChallengeGoal[];
  oncePerDay: boolean;
  publicProgress: boolean;
  badgeId: string | null;
}

export interface ChallengeInput {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  /** A newly picked file; uploaded as CHALLENGE_COVER. */
  cover?: File | null;
  removeCover?: boolean;
  startsAt: string;
  endsAt: string;
  points: number;
  allowLateJoiners: boolean;
  goals: ChallengeGoal[];
  oncePerDay: boolean;
  publicProgress: boolean;
  badgeId: string | null;
  publish: boolean;
}

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type BadgeCriterion = "posts_30_days" | "replies_30_days" | "check_ins_7_days" | "streak_days" | "challenges_completed" | "lifetime_points" | "manual";

export interface Badge {
  id: string;
  emoji: string;
  imageUrl?: string;
  name: string;
  rarity: Rarity;
  description: string;
  criterion: BadgeCriterion;
  threshold: number | null;
  points: number;
  earnedBy: number;
  active: boolean;
  /** Card colour, from the rarity (the API has no colour). */
  tint: "green" | "pink" | "amber" | "blue" | "violet";
}

export interface BadgeInput {
  emoji: string;
  name: string;
  description: string;
  rarity: Rarity;
  criterion: BadgeCriterion;
  threshold: number | null;
  points: number;
  active: boolean;
}

export interface StreakMilestone {
  id: string;
  days: number;
  name: string;
  emoji: string;
  points: number;
  active: boolean;
  reached: number;
}

export interface LeaderEntry {
  memberId: string;
  name: string;
  username: string;
  avatarUrl?: string;
  plan: PlanId;
  status: "active" | "inactive" | "suspended";
  rank: number;
  /** Positive = moved up since last period. */
  movement: number;
  streakDays: number;
  badges: string[];
  points: number;
}

export interface RewardsOverview {
  totalPoints: { value: number; trend: Trend };
  activeChallenges: { value: number; trend: Trend };
  badgesCreated: { value: number; trend: Trend };
  membersEngaged: { value: number; trend: Trend };
  engagement: { label: string; active: number; inactive: number }[];
  quickStats: { id: string; label: string; value: number; change: number }[];
  topChallenges: Challenge[];
  topMembers: LeaderEntry[];
  /** The signed-in admin's own position, when the API sends it. */
  you?: { rank: number; of: number; points: number };
  updatedAt?: string;
}

export type LeaderSort = "rank" | "points" | "streak" | "movement";
export type LeaderPeriod = "week" | "month" | "all";

export interface ListFilters {
  search: string;
  page: number;
  pageSize: number;
}

export interface ActionFilters extends ListFilters {
  sort: "newest" | "points" | "name";
}

export interface ChallengeFilters extends ListFilters {
  tab: "all" | ChallengeStatus;
  sort: "newest" | "oldest" | "participants";
}

export interface LeaderFilters extends ListFilters {
  sort: LeaderSort;
  period: LeaderPeriod;
}

export type HistorySource = "action" | "challenge" | "badge" | "streak" | "adjustment" | "reversal" | "daily_tasks" | "purchase";

export interface PointsHistoryItem {
  id: string;
  date: string;
  activity: string;
  context: string;
  balance: number | null;
  source: HistorySource;
  points: number;
}

export interface MemberRewards {
  rank: number | null;
  totalPoints: number;
  currentStreak: number;
  challengesCompleted: number;
  badges: Badge[];
  participation: { id: string; title: string; members: number; progress: number; coverUrl?: string }[];
}

export type ActionList = Paginated<PointAction>;
export type ChallengeList = Paginated<Challenge> & { counts: Record<"all" | ChallengeStatus, number> };
export type LeaderList = Paginated<LeaderEntry>;
export type HistoryList = Paginated<PointsHistoryItem>;
