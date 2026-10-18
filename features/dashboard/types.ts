import type { Paginated } from "@/types/common";

export type KpiTone = "blue" | "orange" | "purple" | "pink";

export interface Kpi {
  id: string;
  label: string;
  value: number;
  changePercent: number;
  tone: KpiTone;
  /** Recent values for the card's trend line, oldest first. */
  trend: number[];
}

export interface AttentionItem {
  id: "anonymous-posts" | "reported-content" | "expiring-subscriptions";
  count: number;
  label: string;
  caption: string;
  href: string;
}

export type GrowthMetric = "overview" | "revenue" | "engagements" | "content";

export interface GrowthPoint {
  label: string;
  total: number;
  active: number;
  signups: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  hosts: { name: string; avatarUrl?: string }[];
}

export type ActivityKind = "course" | "discussion" | "members" | "event";

export interface Activity {
  id: string;
  kind: ActivityKind;
  title: string;
  area: string;
  createdAt: string;
}

export interface ActiveSpace {
  id: string;
  name: string;
  members: number;
  /** Share of members active this period, 0–100. */
  activity: number;
  coverUrl: string;
  recentAvatars: string[];
}

export interface DashboardOverview {
  kpis: Kpi[];
  attention: AttentionItem[];
  growth: Record<GrowthMetric, GrowthPoint[]>;
  events: CalendarEvent[];
  activities: Activity[];
  spaces: ActiveSpace[];
}

export type MemberPlan = "Essential" | "Growth" | "Inner Circle";
export type MemberStatus = "active" | "inactive";

export interface DashboardMember {
  id: string;
  memberId: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  joinedAt: string;
  engagement: number;
  lastActiveAt: string;
  plan: MemberPlan;
  status: MemberStatus;
}

export type MemberSort = "newest" | "oldest" | "engagement";

export interface DashboardMemberFilters {
  search: string;
  sort: MemberSort;
  page: number;
  pageSize: 10 | 20 | 50;
}

export type DashboardMemberList = Paginated<DashboardMember>;
