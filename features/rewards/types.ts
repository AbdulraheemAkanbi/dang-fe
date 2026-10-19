import type { PlanId } from "@/features/members/types";
import type { Paginated, Trend } from "@/types/common";

export type ActionCategory = "community" | "events" | "challenges" | "learning";
export type Frequency = "per-action" | "per-day" | "per-week" | "once";

export interface PointAction {
  id: string;
  name: string;
  description: string;
  category: ActionCategory;
  points: number;
  frequency: Frequency;
  active: boolean;
  excludeSpam: boolean;
  requireApproval: boolean;
  /** Empty = all tiers. */
  tiers: PlanId[];
}

export type ChallengeStatus = "draft" | "published" | "active" | "ended";
export type ChallengeType = "personal-growth" | "virtual" | "in-person";
export type GoalKind = "actions" | "streak" | "posts" | "events";

export interface Challenge {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  type: ChallengeType;
  coverUrl?: string;
  startsAt: string;
  endsAt: string;
  points: number;
  status: ChallengeStatus;
  participants: number;
  /** 0–100 of participants who finished. */
  completion: number;
  allowLateJoiners: boolean;
  goal: { kind: GoalKind; target: number; days: number };
  anyOrder: boolean;
  oncePerDay: boolean;
  publicProgress: boolean;
  badgeId: string | null;
}

export type ChallengeInput = Omit<Challenge, "id" | "participants" | "completion">;

export type Rarity = "common" | "rare" | "legendary";

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  rarity: Rarity;
  description: string;
  criteria: string;
  points: number;
  earnedBy: number;
  tint: "green" | "pink" | "amber" | "blue" | "violet";
}

export type BadgeInput = Omit<Badge, "id" | "earnedBy">;

export interface StreakMilestone {
  id: string;
  days: number;
  name: string;
  emoji: string;
  points: number;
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
  /** The signed-in admin's own position, for the "YOU" row. */
  you: { rank: number; of: number; points: number };
  updatedAt: string;
}

export type LeaderSort = "rank" | "points" | "streak" | "movement";

export interface ListFilters {
  search: string;
  page: number;
  pageSize: number;
}

export interface ActionFilters extends ListFilters {
  sort: "newest" | "points" | "name";
}

export interface ChallengeFilters extends ListFilters {
  sort: "newest" | "oldest" | "participants";
}

export interface LeaderFilters extends ListFilters {
  sort: LeaderSort;
}

export interface PointsHistoryItem {
  id: string;
  date: string;
  activity: string;
  context: string;
  balance: number;
  source: "Challenge" | "Daily Action" | "Points Rule" | "Badge" | "Streak";
  points: number;
}

export interface MemberRewards {
  rank: number;
  totalPoints: number;
  currentStreak: number;
  challengesCompleted: number;
  badges: Badge[];
  participation: { id: string; title: string; members: number; progress: number; coverUrl?: string }[];
  history: PointsHistoryItem[];
}

export type ActionList = Paginated<PointAction>;
export type ChallengeList = Paginated<Challenge>;
export type LeaderList = Paginated<LeaderEntry>;
