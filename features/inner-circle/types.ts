import type { Paginated, Trend } from "@/types/common";
import type { Member, MemberStatus } from "@/features/members/types";

export type RangePreset = "7d" | "30d" | "90d";

export interface IcStat {
  id: "members" | "sessions" | "messages" | "media";
  label: string;
  value: number;
  trend: Trend;
}

export interface ChatAuthor {
  id: string;
  name: string;
  avatarUrl?: string;
  isAdmin: boolean;
}

export interface Reaction {
  emoji: string;
  count: number;
  /** The signed-in admin reacted. */
  mine: boolean;
}

export interface Attachment {
  id: string;
  kind: "file" | "link" | "image";
  label: string;
  /** Data URL for uploads, https URL for links. */
  url?: string;
}

export interface ChatMessage {
  id: string;
  author: ChatAuthor;
  body: string;
  at: string;
  imageUrl?: string;
  attachments: Attachment[];
  reactions: Reaction[];
  /** Pinned to the top of the chat by an admin. */
  pinned?: boolean;
  /** Starred by the signed-in admin (only she sees it). */
  starred?: boolean;
}

export interface ChatSummary {
  id: string;
  name: string;
  subtitle: string;
  people: number;
  /** Members seen in the last few minutes. */
  activeNow: number;
  totalMessages: number;
  lastMessageAt: string;
}

export interface Schedule {
  id: string;
  title: string;
  at: string;
  reminder: boolean;
}

export type MeetingStatus = "live" | "upcoming" | "ended";
export type MeetingFormat = "video" | "audio" | "in_person";

export interface Meeting {
  id: string;
  title: string;
  category: string;
  description: string;
  format: MeetingFormat;
  hostName: string;
  hostAvatarUrl?: string;
  startsAt: string;
  endsAt: string;
  status: MeetingStatus;
  interested: number;
  /** Avatars shown in the interested stack. */
  interestedAvatars: string[];
  reminded: boolean;
  notify: boolean;
  record: boolean;
  published: boolean;
  likes: number;
  /** The signed-in admin has liked the meeting post. */
  liked?: boolean;
  replies: number;
  /** People in the room right now (live sessions). */
  listening?: number;
}

export interface MeetingInput {
  title: string;
  category: string;
  description: string;
  format: MeetingFormat;
  startsAt: string;
  endsAt: string;
  notify: boolean;
  record: boolean;
  published: boolean;
}

export interface IcOverview {
  stats: IcStat[];
  recent: ChatMessage[];
  upcoming: Meeting[];
}

export type IcMemberSort = "newest" | "oldest" | "name" | "engagement";

export interface IcMemberFilters {
  search: string;
  status: MemberStatus | "all";
  sort: IcMemberSort;
  page: number;
  pageSize: number;
}

/** A circle member with her circle-only state on top of the Members record. */
export interface IcMember extends Member {
  circleAdmin: boolean;
  /** ISO time she can post again. */
  mutedUntil?: string;
  /** Strikes inside the reset window. */
  strikes: number;
}

export interface IcMemberList extends Paginated<IcMember> {
  counts: Record<MemberStatus | "all", number>;
}

/* ---------- Circle settings and rules ---------- */

export type CirclePrivacy = "private" | "invite";
export type WhoCanPost = "all" | "admins_hosts" | "admins";
export type SlowMode = "off" | "10s" | "30s" | "1m" | "5m";
export type QuietPeriod = "none" | "24h" | "3d" | "7d";
export type OnMatch = "hide_notify" | "hide" | "flag";
export type StrikeReset = "7" | "30" | "90";

export interface Guideline {
  id: string;
  text: string;
}

export interface CircleSettings {
  name: string;
  tagline: string;
  photoUrl?: string;
  privacy: CirclePrivacy;
  /** Members can start audio rooms (Rules: "Who can start audio rooms" = all members). */
  canInvite: boolean;
  showMemberList: boolean;
  guidelinesOn: boolean;
  requireAccept: boolean;
  guidelines: Guideline[];
  whoCanPost: WhoCanPost;
  slowMode: SlowMode;
  allowLinks: boolean;
  allowMedia: boolean;
  allowVoice: boolean;
  audioRooms: WhoCanPost;
  quietPeriod: QuietPeriod;
  blocked: string[];
  onMatch: OnMatch;
  autoFlag: boolean;
  strikeReset: StrikeReset;
  emailMember: boolean;
}

export type StrikeConsequence = "warning" | "muted" | "removed";

export interface Strike {
  id: string;
  memberId: string;
  rule: string;
  /** What she wrote. */
  quote: string;
  at: string;
  consequence: StrikeConsequence;
}

export type DefaultKind = "blocked" | "warned" | "muted" | "held";

export interface Defaulter {
  id: string;
  memberId: string;
  name: string;
  kind: DefaultKind;
  detail: string;
  at: string;
}

export interface RulesSummary {
  settings: CircleSettings;
  activeRules: number;
  defaulters: Defaulter[];
  counts: Record<"blocked" | "warned" | "muted", number>;
}

export interface MemberStrikes {
  member: IcMember;
  strikes: Strike[];
  /** When the oldest strike drops off. */
  resetsAt?: string;
  max: number;
}

export interface SendMessageInput {
  body: string;
  imageUrl?: string;
  attachments?: Attachment[];
}
