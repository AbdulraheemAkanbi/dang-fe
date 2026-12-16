import type { Paginated, Trend } from "@/types/common";

export type PlanId = "free" | "baby" | "boss" | "leader";
export type MemberStatus = "active" | "inactive" | "suspended";

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  /** Naira per billing period. */
  price: number;
  interval: "month" | "year";
}

export interface Member {
  id: string;
  memberId: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  plan: PlanId;
  status: MemberStatus;
  joinedAt: string;
  lastActiveAt: string;
  /** 0–100 */
  engagement: number;
  content: number;
  community: number;
  location: string;
  industry: string;
  gender: string;
  dateOfBirth: string;
  timezone: string;
  jobTitle: string;
  posts: number;
  following: number;
  followers: number;
  streaks: number;
  connections: number;
  communities: number;
  twoFactor: boolean;
  passwordChangedAt: string;
  recoveryCodes: string[];
  flags: {
    failedPayment: boolean;
    incompleteProfile: boolean;
    flagged: boolean;
    cancelled: boolean;
  };
}

export type ActivityKind =
  | "post"
  | "comment"
  | "event"
  | "space"
  | "lesson"
  | "photos"
  | "rsvp"
  | "joined";

export interface MemberActivity {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  at: string;
  photos?: string[];
}

export interface MembershipRecord {
  id: string;
  plan: string;
  description: string;
  period: string;
  status: "current" | "completed" | "cancelled";
}

export interface Payment {
  id: string;
  type: string;
  invoice: string;
  date: string;
  amount: number;
  status: "paid" | "failed" | "refunded";
}

export interface Session {
  id: string;
  device: string;
  location: string;
  lastSeen: string;
  current: boolean;
}

export interface MemberSpace {
  id: string;
  name: string;
  role: "member" | "moderator";
  joinedAt: string;
  posts: number;
}

export interface BusinessProfile {
  id: string;
  business: string;
  role: string;
  tagline: string;
  tags: string[];
  location: string;
}

export interface MemberDetail extends Member {
  activity: MemberActivity[];
  membershipHistory: MembershipRecord[];
  payments: Payment[];
  sessions: Session[];
  spaces: MemberSpace[];
  businesses: BusinessProfile[];
  currentPeriod: { start: string; end: string };
  startedAt: string;
}

export interface MembersOverview {
  totalMembers: { value: number; trend: Trend };
  activeMembers: { value: number; trend: Trend };
  revenue: { value: number; trend: Trend };
  expiringSoon: { value: number; trend: Trend };
  growth: { label: string; value: number }[];
  distribution: { plan: PlanId; count: number }[];
  attention: {
    failedPayments: number;
    incompleteProfiles: number;
    flagged: number;
    cancelled: number;
  };
  updatedAt: string;
}

export type MemberSort = "newest" | "oldest" | "engagement" | "name";
export type AttentionFilter =
  | "failed-payments"
  | "incomplete-profiles"
  | "flagged"
  | "cancelled";

export interface MemberFilters {
  status: MemberStatus | "all";
  search: string;
  sort: MemberSort;
  attention: AttentionFilter | "";
  page: number;
  pageSize: number;
}

export interface MemberList extends Paginated<Member> {
  counts: Record<MemberStatus | "all", number>;
}

export interface MessageInput {
  channel: "in-app" | "email" | "both";
  subject: string;
  body: string;
  /** The picked file. It is uploaded when the message is sent. */
  attachment?: File;
}

export interface NewMemberInput {
  name: string;
  email: string;
  plan: PlanId;
}
