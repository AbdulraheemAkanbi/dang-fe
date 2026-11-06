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
}

export interface ChatSummary {
  id: string;
  name: string;
  subtitle: string;
  people: number;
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

export type IcMember = Member;
export type IcMemberSort = "newest" | "oldest" | "name" | "engagement";

export interface IcMemberFilters {
  search: string;
  status: MemberStatus | "all";
  sort: IcMemberSort;
  page: number;
  pageSize: number;
}

export interface IcMemberList extends Paginated<IcMember> {
  counts: Record<MemberStatus | "all", number>;
}

export interface SendMessageInput {
  body: string;
  imageUrl?: string;
  attachments?: Attachment[];
}
