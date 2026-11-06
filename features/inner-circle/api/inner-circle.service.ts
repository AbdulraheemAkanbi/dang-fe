import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { memberStore } from "@/features/members/data/mock";
import {
  ADMIN_AUTHOR,
  CHAT,
  isInnerCircle,
  meetingStore,
  messageStore,
  scheduleStore,
} from "../data/mock";
import type {
  ChatMessage,
  ChatSummary,
  IcMemberFilters,
  IcMemberList,
  IcOverview,
  Meeting,
  MeetingInput,
  MeetingStatus,
  RangePreset,
  Schedule,
  SendMessageInput,
} from "../types";

const delay = (ms = 300): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const RANGE_DAYS: Record<RangePreset, number> = { "7d": 7, "30d": 30, "90d": 90 };
const RANGE_LABEL: Record<RangePreset, string> = {
  "7d": "vs last week",
  "30d": "vs last month",
  "90d": "vs last quarter",
};

/** Members who have been removed from the circle (they keep their DANG account). */
const removed = new Set<string>();
const circleMembers = () =>
  memberStore.filter((m) => isInnerCircle(m.plan) && !removed.has(m.id));

function refreshMeetingStatus(m: Meeting, now: number) {
  const start = new Date(m.startsAt).getTime();
  const end = new Date(m.endsAt).getTime();
  m.status = now >= end ? "ended" : now >= start ? "live" : "upcoming";
}

export const innerCircleService = {
  async getOverview(range: RangePreset): Promise<IcOverview> {
    if (!isMockMode) return apiRequest<IcOverview>("/inner-circle/overview", { query: { range } });
    await delay();
    const now = Date.now();
    const since = now - RANGE_DAYS[range] * 86_400_000;
    meetingStore.forEach((m) => refreshMeetingStatus(m, now));
    const upcoming = meetingStore
      .filter((m) => m.status !== "ended")
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const inRange = messageStore.filter((m) => new Date(m.at).getTime() >= since);
    const media = messageStore.filter((m) => m.imageUrl || m.attachments.length > 0).length;
    const periodLabel = RANGE_LABEL[range];
    return {
      stats: [
        { id: "members", label: "Total Members", value: circleMembers().length, trend: { changePercent: 8.4, periodLabel } },
        { id: "sessions", label: "Upcoming Sessions", value: upcoming.length, trend: { changePercent: 8.4, periodLabel } },
        { id: "messages", label: "Total Messages", value: inRange.length, trend: { changePercent: 8.4, periodLabel } },
        { id: "media", label: "Shared Media", value: media, trend: { changePercent: 8.4, periodLabel } },
      ],
      recent: messageStore.filter((m) => m.body).slice(-3),
      upcoming: upcoming.slice(0, 4),
    };
  },

  async getChat(): Promise<ChatSummary> {
    if (!isMockMode) return apiRequest<ChatSummary>("/inner-circle/chat");
    await delay(150);
    return {
      ...CHAT,
      people: circleMembers().length,
      totalMessages: messageStore.length,
      lastMessageAt: messageStore.at(-1)?.at ?? new Date().toISOString(),
    };
  },

  async listMessages(): Promise<ChatMessage[]> {
    if (!isMockMode) return apiRequest<ChatMessage[]>("/inner-circle/messages");
    await delay(200);
    return messageStore.map((m) => ({ ...m, reactions: m.reactions.map((r) => ({ ...r })) }));
  },

  async sendMessage(input: SendMessageInput): Promise<ChatMessage> {
    if (!isMockMode)
      return apiRequest<ChatMessage>("/inner-circle/messages", { method: "POST", body: input });
    await delay(250);
    if (!input.body.trim() && !input.imageUrl && !input.attachments?.length)
      throw new ApiError(400, "Message is empty");
    const message: ChatMessage = {
      id: createId(),
      author: ADMIN_AUTHOR,
      body: input.body.trim(),
      at: new Date().toISOString(),
      imageUrl: input.imageUrl,
      attachments: input.attachments ?? [],
      reactions: [],
    };
    messageStore.push(message);
    return message;
  },

  async toggleReaction(messageId: string, emoji: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/inner-circle/messages/${messageId}/reactions`, { method: "POST", body: { emoji } });
    await delay(120);
    const message = messageStore.find((m) => m.id === messageId);
    if (!message) throw new ApiError(404, "Message not found");
    const existing = message.reactions.find((r) => r.emoji === emoji);
    if (!existing) message.reactions.push({ emoji, count: 1, mine: true });
    else {
      existing.count += existing.mine ? -1 : 1;
      existing.mine = !existing.mine;
      if (existing.count <= 0) message.reactions = message.reactions.filter((r) => r !== existing);
    }
  },

  async listSchedules(): Promise<Schedule[]> {
    if (!isMockMode) return apiRequest<Schedule[]>("/inner-circle/schedules");
    await delay(150);
    return [...scheduleStore].sort((a, b) => a.at.localeCompare(b.at));
  },

  async toggleScheduleReminder(id: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/inner-circle/schedules/${id}/reminder`, { method: "POST" });
    await delay(150);
    const s = scheduleStore.find((x) => x.id === id);
    if (!s) throw new ApiError(404, "Schedule not found");
    s.reminder = !s.reminder;
  },

  async listMeetings(status: Exclude<MeetingStatus, "ended">): Promise<Meeting[]> {
    if (!isMockMode) return apiRequest<Meeting[]>("/inner-circle/meetings", { query: { status } });
    await delay(250);
    const now = Date.now();
    meetingStore.forEach((m) => refreshMeetingStatus(m, now));
    return meetingStore
      .filter((m) => m.status === status)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  },

  async createMeeting(input: MeetingInput): Promise<Meeting> {
    if (!isMockMode)
      return apiRequest<Meeting>("/inner-circle/meetings", { method: "POST", body: input });
    await delay(500);
    const meeting: Meeting = {
      ...input,
      id: createId(),
      hostName: ADMIN_AUTHOR.name,
      hostAvatarUrl: ADMIN_AUTHOR.avatarUrl,
      status: "upcoming",
      interested: 0,
      interestedAvatars: [],
      reminded: false,
      likes: 0,
      replies: 0,
    };
    refreshMeetingStatus(meeting, Date.now());
    meetingStore.push(meeting);
    // Published meetings also show in the Conversations "Schedules" list.
    if (input.published)
      scheduleStore.push({ id: `s-${meeting.id}`, title: meeting.title, at: meeting.startsAt, reminder: input.notify });
    return meeting;
  },

  async toggleMeetingReminder(id: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/inner-circle/meetings/${id}/reminder`, { method: "POST" });
    await delay(150);
    const m = meetingStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Meeting not found");
    m.reminded = !m.reminded;
    m.interested += m.reminded ? 1 : -1;
  },

  async toggleMeetingLike(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/meetings/${id}/like`, { method: "POST" });
    await delay(150);
    const m = meetingStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Meeting not found");
    m.liked = !m.liked;
    m.likes = Math.max(0, m.likes + (m.liked ? 1 : -1));
  },

  async listMembers(f: IcMemberFilters): Promise<IcMemberList> {
    if (!isMockMode)
      return apiRequest<IcMemberList>("/inner-circle/members", { query: { ...f } });
    await delay(250);
    const q = f.search.trim().toLowerCase();
    const searched = circleMembers().filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q)
    );
    const counts = {
      all: searched.length,
      active: searched.filter((m) => m.status === "active").length,
      inactive: searched.filter((m) => m.status === "inactive").length,
      suspended: searched.filter((m) => m.status === "suspended").length,
    };
    const rows = searched
      .filter((m) => f.status === "all" || m.status === f.status)
      .sort((a, b) => {
        switch (f.sort) {
          case "oldest":
            return a.joinedAt.localeCompare(b.joinedAt);
          case "name":
            return a.name.localeCompare(b.name);
          case "engagement":
            return b.engagement - a.engagement;
          default:
            return b.joinedAt.localeCompare(a.joinedAt);
        }
      });
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      counts,
    };
  },

  async removeMember(id: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/inner-circle/members/${id}`, { method: "DELETE" });
    await delay(350);
    if (!circleMembers().some((m) => m.id === id)) throw new ApiError(404, "Not in the Inner Circle");
    removed.add(id);
  },
};
