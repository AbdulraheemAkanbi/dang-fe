import type { MemberStatus } from "@/features/members/types";

/* ---------- Overview ---------- */

export interface IcStat {
  id: "members" | "sessions" | "strikes" | "pending";
  label: string;
  value: number;
  /** Small line under the number ("3 joined this week"). */
  hint?: string;
}

export interface IcOverview {
  name: string;
  /** The circle's space: adding members and reviewing applications go through Spaces. */
  spaceId?: string;
  stats: IcStat[];
  /** The next three sessions (live first). */
  upcoming: Meeting[];
  /** Member counts by status, for the chat header. */
  members: number;
}

/* ---------- Chat (Stream) ---------- */

export interface ChatAuthor {
  id: string;
  name: string;
  avatarUrl?: string;
  isAdmin: boolean;
}

export interface Reaction {
  emoji: string;
  /** Stream reaction type ("like", "love" or the emoji itself). */
  type?: string;
  count: number;
  /** The signed-in admin reacted. */
  mine: boolean;
}

export interface Attachment {
  id: string;
  kind: "file" | "link" | "image";
  label: string;
  /** Data URL for a file still being sent, https URL otherwise. */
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
  /** Deleted for everyone (can still be restored). */
  deleted?: boolean;
}

export interface ChatSummary {
  name: string;
  people: number;
  /** People with the chat open right now (Stream watchers). */
  activeNow: number;
  lastMessageAt?: string;
}

export interface SendMessageInput {
  body: string;
  imageUrl?: string;
  attachments?: Attachment[];
}

export interface SearchHit {
  id: string;
  author: ChatAuthor;
  body: string;
  at: string;
  starred: boolean;
}

export type FlagOutcome = "blocked" | "flagged";
export type FlagCheck = "link" | "media" | "voice_note" | "blocked_phrase" | "repeated";

/** A message the circle rules blocked (never posted) or flagged (posted, for review). */
export interface ChatFlag {
  id: string;
  messageId?: string;
  author: ChatAuthor;
  body: string;
  outcome: FlagOutcome;
  check: FlagCheck;
  /** The phrase or rule that matched. */
  matched?: string;
  at: string;
  reviewed: boolean;
}

/* ---------- Meetings ---------- */

export type MeetingStatus = "live" | "upcoming" | "past" | "draft" | "cancelled";
export type MeetingTab = "live" | "upcoming" | "past" | "drafts" | "cancelled";

export interface Meeting {
  id: string;
  title: string;
  description: string;
  hostId?: string;
  hostName: string;
  hostAvatarUrl?: string;
  speakerIds: string[];
  startsAt: string;
  endsAt: string;
  timezone: string;
  status: MeetingStatus;
  /** Members who tapped "Remind me". */
  interested: number;
  /** Avatars shown in the interested stack. */
  interestedAvatars: string[];
  /** People in the room right now (live sessions). */
  listening?: number;
  record: boolean;
  hasRecording: boolean;
  shareUrl?: string;
  coverUrl?: string;
  cancelReason?: string;
}

export interface MeetingInput {
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  record: boolean;
  /** Create only: publish now (else a draft). */
  publish?: boolean;
  /** Tell every member when it is published. */
  notifyMembers?: boolean;
  /** Data URL of a new cover. */
  coverUrl?: string;
}

export interface MeetingList {
  items: Meeting[];
  counts: Record<MeetingTab | "all", number>;
  page: number;
  totalPages: number;
}

/** Owner token for the live room (Daily). */
export interface JoinTicket {
  url?: string;
  token?: string;
}

/* ---------- Members ---------- */

export type IcMemberSort = "joined_desc" | "joined_asc" | "name" | "last_active" | "engagement";

export interface IcMemberFilters {
  search: string;
  status: MemberStatus | "all";
  sort: IcMemberSort;
  page: number;
  pageSize: number;
}

/** A circle member with her circle-only state. Her DANG account is never changed by circle actions. */
export interface IcMember {
  id: string;
  memberId: string;
  name: string;
  username: string;
  avatarUrl?: string;
  joinedAt: string;
  lastActiveAt?: string;
  /** 0–100 */
  engagement: number;
  status: MemberStatus;
  circleAdmin: boolean;
  /** ISO time she can post again. */
  mutedUntil?: string;
  /** Strikes inside the reset window. */
  strikes: number;
}

export interface IcMemberList {
  items: IcMember[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  counts: Record<MemberStatus | "all", number>;
}

export type MuteHours = 1 | 8 | 24 | 72 | 168;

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

export type LadderConsequence = "warning" | "mute" | "removal";

export interface LadderStep {
  consequence: LadderConsequence;
  /** Required for a mute. */
  muteHours?: number;
}

/** `/settings` and `/rules` together: the drawer and the Rules tab edit the same object. */
export interface CircleSettings {
  /* /settings */
  name: string;
  tagline: string;
  photoUrl?: string;
  privacy: CirclePrivacy;
  canSendMedia: boolean;
  canStartAudio: boolean;
  canInvite: boolean;
  showMemberList: boolean;
  /* /rules */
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
  ladder: LadderStep[];
}

export type StrikeConsequence = "warning" | "muted" | "removed";

export interface Strike {
  id: string;
  rule: string;
  /** What she wrote. */
  quote?: string;
  /** The note sent to her. */
  note?: string;
  at: string;
  consequence: StrikeConsequence;
  /** Cleared strikes stay in the history. */
  cleared: boolean;
}

export type DefaultKind = "warned" | "muted" | "removed";

export interface Defaulter {
  id: string;
  memberId: string;
  name: string;
  avatarUrl?: string;
  kind: DefaultKind;
  detail: string;
  at: string;
}

export interface RulesSummary {
  settings: CircleSettings;
  activeRules: number;
  defaulters: Defaulter[];
  counts: Record<DefaultKind, number>;
}

export interface MemberStrikes {
  member: IcMember;
  /** Newest first, cleared ones included. */
  strikes: Strike[];
  /** Strikes inside the reset window. */
  active: number;
  /** Steps on the ladder. */
  max: number;
  /** "2 of 3 · resets 14 Dec" as the API words it. */
  summary?: string;
  resetsAt?: string;
}

export interface StrikeInput {
  ruleId?: string;
  rule?: string;
  excerpt?: string;
  note?: string;
}

/* ---------- Named rules ---------- */

export type NamedRuleType = "guideline" | "posting_limit" | "word_filter" | "media_rule";
export type NamedRuleAction = "block_and_warn" | "block_quietly" | "post_and_flag";

export interface NamedRule {
  id: string;
  name: string;
  type: NamedRuleType;
  memberText: string;
  phrases: string[];
  action: NamedRuleAction;
  countsAsStrike: boolean;
  showToMembers: boolean;
  notifyAdmins: boolean;
  published: boolean;
  /** Blocked/flagged messages and warned/muted/removed strikes in the window. */
  activity: { blocked: number; flagged: number; warned: number; muted: number; removed: number };
}

export interface NamedRuleInput {
  name: string;
  type: NamedRuleType;
  memberText: string;
  phrases: string[];
  action: NamedRuleAction;
  countsAsStrike: boolean;
  showToMembers: boolean;
  notifyAdmins: boolean;
}
