import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { memberStore } from "@/features/members/data/mock";
import type { Member } from "@/features/members/types";
import {
  ADMIN_AUTHOR,
  CHAT,
  circleAdmins,
  circleSettings,
  circleSuspended,
  defaulterStore,
  isInnerCircle,
  meetingStore,
  messageStore,
  mutedUntil,
  scheduleStore,
  strikeStore,
} from "../data/mock";
import type {
  ChatMessage,
  ChatSummary,
  CircleSettings,
  Defaulter,
  IcMember,
  IcMemberFilters,
  MemberStrikes,
  RulesSummary,
  Strike,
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
const DAY = 86_400_000;
const MAX_STRIKES = 3;

const strikesFor = (id: string, now = Date.now()) =>
  strikeStore
    .filter((s) => s.memberId === id && now - new Date(s.at).getTime() < Number(circleSettings.strikeReset) * DAY)
    .sort((a, b) => b.at.localeCompare(a.at));

/** Members record + circle-only state. Suspended here only changes her status inside the circle. */
const enrich = (m: Member, now = Date.now()): IcMember => {
  const until = mutedUntil.get(m.id);
  return {
    ...m,
    status: circleSuspended.has(m.id) ? "suspended" : m.status,
    circleAdmin: circleAdmins.has(m.id),
    mutedUntil: until && new Date(until).getTime() > now ? until : undefined,
    strikes: strikesFor(m.id, now).length,
  };
};
const circleMembers = () =>
  memberStore.filter((m) => isInnerCircle(m.plan) && !removed.has(m.id)).map((m) => enrich(m));

function findMember(id: string): IcMember {
  const m = circleMembers().find((x) => x.id === id);
  if (!m) throw new ApiError(404, "Not in the Inner Circle");
  return m;
}

function findMessage(id: string): ChatMessage {
  const m = messageStore.find((x) => x.id === id);
  if (!m) throw new ApiError(404, "Message not found");
  return m;
}

const note = (memberId: string, kind: Defaulter["kind"], detail: string) => {
  const m = memberStore.find((x) => x.id === memberId);
  defaulterStore.unshift({ id: createId(), memberId, name: m?.name ?? "A member", kind, detail, at: new Date().toISOString() });
};

/** Each switched-on restriction counts as one rule. The strike ladder is one more. */
const activeRules = (c: CircleSettings) =>
  [
    c.guidelinesOn,
    c.requireAccept,
    c.whoCanPost !== "all",
    c.slowMode !== "off",
    !c.allowLinks,
    !c.allowMedia,
    !c.allowVoice,
    c.audioRooms !== "all",
    c.quietPeriod !== "none",
    c.blocked.length > 0,
    c.autoFlag,
  ].filter(Boolean).length;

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
      name: circleSettings.name,
      people: circleMembers().length,
      activeNow: circleMembers().filter((m) => Date.now() - new Date(m.lastActiveAt).getTime() < 3 * 3_600_000).length,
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

  /* ---------- Messages: pin, star, delete ---------- */

  async pinMessage(id: string, pinned: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/messages/${id}`, { method: "PATCH", body: { pinned } });
    await delay(150);
    findMessage(id).pinned = pinned;
  },

  async starMessage(id: string, starred: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/messages/${id}/star`, { method: starred ? "POST" : "DELETE" });
    await delay(120);
    findMessage(id).starred = starred;
  },

  /** Deletes for everyone. Returns what's needed to put it back. */
  async deleteMessage(id: string): Promise<{ message: ChatMessage; index: number }> {
    if (!isMockMode) return apiRequest(`/inner-circle/messages/${id}`, { method: "DELETE" });
    await delay(250);
    const index = messageStore.findIndex((m) => m.id === id);
    if (index < 0) throw new ApiError(404, "Message not found");
    const [message] = messageStore.splice(index, 1);
    return { message: message!, index };
  },

  async restoreMessage(v: { message: ChatMessage; index: number }): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/messages/${v.message.id}/restore`, { method: "POST" });
    await delay(200);
    messageStore.splice(Math.min(v.index, messageStore.length), 0, v.message);
  },

  /* ---------- Member actions ---------- */

  async setCircleAdmin(id: string, admin: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/members/${id}`, { method: "PATCH", body: { circleAdmin: admin } });
    await delay(250);
    findMember(id);
    if (admin) circleAdmins.add(id);
    else circleAdmins.delete(id);
  },

  /** She can read but not post until the time runs out. */
  async mute(id: string, hours = 24): Promise<string> {
    if (!isMockMode) return apiRequest<string>(`/inner-circle/members/${id}/mute`, { method: "POST", body: { hours } });
    await delay(250);
    findMember(id);
    const until = new Date(Date.now() + hours * 3_600_000).toISOString();
    mutedUntil.set(id, until);
    note(id, "muted", `Muted ${hours} hours by an admin`);
    return until;
  },

  async unmute(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/members/${id}/mute`, { method: "DELETE" });
    await delay(200);
    mutedUntil.delete(id);
  },

  async setSuspended(id: string, suspended: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/members/${id}`, { method: "PATCH", body: { suspended } });
    await delay(300);
    findMember(id);
    if (suspended) circleSuspended.add(id);
    else circleSuspended.delete(id);
  },

  async restoreMember(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/members/${id}/restore`, { method: "POST" });
    await delay(200);
    removed.delete(id);
  },

  /* ---------- Settings and rules ---------- */

  async getSettings(): Promise<CircleSettings> {
    if (!isMockMode) return apiRequest<CircleSettings>("/inner-circle/settings");
    await delay(150);
    return structuredClone(circleSettings);
  },

  async updateSettings(patch: Partial<CircleSettings>): Promise<CircleSettings> {
    if (!isMockMode) return apiRequest<CircleSettings>("/inner-circle/settings", { method: "PATCH", body: patch });
    await delay(250);
    if (patch.name !== undefined && !patch.name.trim()) throw new ApiError(422, "The circle needs a name");
    if (patch.guidelines?.some((g) => !g.text.trim())) throw new ApiError(422, "A guideline can’t be empty");
    Object.assign(circleSettings, structuredClone(patch));
    return structuredClone(circleSettings);
  },

  async rules(): Promise<RulesSummary> {
    if (!isMockMode) return apiRequest<RulesSummary>("/inner-circle/rules");
    await delay(200);
    const since = Date.now() - 7 * DAY;
    const week = defaulterStore.filter((d) => new Date(d.at).getTime() >= since).sort((a, b) => b.at.localeCompare(a.at));
    return {
      settings: structuredClone(circleSettings),
      activeRules: activeRules(circleSettings) + 1,
      defaulters: week,
      counts: {
        blocked: week.filter((d) => d.kind === "blocked").length,
        warned: week.filter((d) => d.kind === "warned").length,
        muted: week.filter((d) => d.kind === "muted").length,
      },
    };
  },

  async memberStrikes(id: string): Promise<MemberStrikes> {
    if (!isMockMode) return apiRequest<MemberStrikes>(`/inner-circle/members/${id}/strikes`);
    await delay(200);
    const m = memberStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Member not found");
    const strikes: Strike[] = strikesFor(id);
    const oldest = strikes.at(-1);
    return {
      member: enrich(m),
      strikes,
      max: MAX_STRIKES,
      resetsAt: oldest ? new Date(new Date(oldest.at).getTime() + Number(circleSettings.strikeReset) * DAY).toISOString() : undefined,
    };
  },

  /** Clears her strikes (and any mute). The note, if any, is sent to her. */
  async clearStrikes(id: string, message?: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/members/${id}/strikes`, { method: "DELETE", body: { message } });
    await delay(300);
    for (let i = strikeStore.length - 1; i >= 0; i -= 1) if (strikeStore[i]!.memberId === id) strikeStore.splice(i, 1);
    mutedUntil.delete(id);
  },

  /* ---------- Meetings: edit and end ---------- */

  async getMeeting(id: string): Promise<Meeting> {
    if (!isMockMode) return apiRequest<Meeting>(`/inner-circle/meetings/${id}`);
    await delay(150);
    const m = meetingStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Meeting not found");
    return { ...m };
  },

  async updateMeeting(id: string, input: MeetingInput): Promise<Meeting> {
    if (!isMockMode) return apiRequest<Meeting>(`/inner-circle/meetings/${id}`, { method: "PATCH", body: input });
    await delay(400);
    const m = meetingStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Meeting not found");
    Object.assign(m, input);
    refreshMeetingStatus(m, Date.now());
    const s = scheduleStore.find((x) => x.id === `s-${id}`);
    if (s) Object.assign(s, { title: m.title, at: m.startsAt });
    return { ...m };
  },

  async endSession(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/inner-circle/meetings/${id}/end`, { method: "POST" });
    await delay(350);
    const m = meetingStore.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "Meeting not found");
    m.endsAt = new Date().toISOString();
    m.status = "ended";
    m.listening = 0;
  },
};
