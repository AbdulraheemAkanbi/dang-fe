import type {
  ChatFlag,
  ChatMessage,
  CircleSettings,
  FlagCheck,
  FlagOutcome,
  IcMemberFilters,
  MeetingInput,
  MeetingTab,
  MuteHours,
  NamedRuleInput,
  SearchHit,
  SendMessageInput,
  StrikeInput,
} from "@/features/inner-circle/types";
import { http } from "./core/http-client";
import { readAllPages } from "./core/paging";
import {
  connectSchema,
  defaultersSchema,
  FLAG_CHECK_CODE,
  flagListSchema,
  joinTicketSchema,
  MATCH_CODE,
  meetingListSchema,
  meetingSchema,
  memberListSchema,
  namedRuleListSchema,
  namedRuleSchema,
  overviewSchema,
  pinnedIdsSchema,
  PRIVACY_CODE,
  profileSchema,
  QUIET_HOURS,
  recordingSchema,
  RULE_ACTION_CODE,
  RULE_TYPE_CODE,
  rulesSchema,
  searchSchema,
  SLOW_SECONDS,
  starredSchema,
  strikesSchema,
  syncSchema,
  WHO_CODE,
  type ChatConnection,
  type CircleProfile,
  type CircleRules,
} from "./contracts/inner-circle.contract";
import { streamChat, type ChannelState } from "./stream-chat";
import { isLocalFile, uploadsService } from "./uploads.service";

/**
 * `/admin/inner-circle/*`. The circle chat itself lives on Stream: `connect` hands out
 * credentials and `services/stream-chat.ts` reads and sends with them; pinning, deleting and
 * starring go through the DANG API so they are audited.
 */

const BASE = "/admin/inner-circle";
const enc = encodeURIComponent;

/* ---------- Settings ⇄ API bodies ---------- */

const PROFILE_KEYS = ["name", "tagline", "photoUrl", "privacy", "canSendMedia", "canStartAudio", "canInvite", "showMemberList"] as const;

async function profileBody(p: Partial<CircleProfile>) {
  const b: Record<string, unknown> = {};
  if (p.name !== undefined) b.name = p.name.trim();
  if (p.tagline !== undefined) b.tagline = p.tagline.trim();
  if (p.privacy !== undefined) b.privacy = PRIVACY_CODE[p.privacy];
  if (p.canSendMedia !== undefined) b.membersCanSendMedia = p.canSendMedia;
  if (p.canStartAudio !== undefined) b.membersCanStartAudio = p.canStartAudio;
  if (p.canInvite !== undefined) b.membersCanInvite = p.canInvite;
  if (p.showMemberList !== undefined) b.membersCanSeeMembers = p.showMemberList;
  if (isLocalFile(p.photoUrl)) b.photoUploadId = await uploadsService.uploadFromUrl(p.photoUrl, "SPACE_COVER");
  return b;
}

function rulesBody(r: Partial<CircleRules>) {
  const guidelines: Record<string, unknown> = {};
  if (r.guidelinesOn !== undefined) guidelines.enabled = r.guidelinesOn;
  if (r.requireAccept !== undefined) guidelines.mustAccept = r.requireAccept;
  if (r.guidelines !== undefined) guidelines.items = r.guidelines.map((g) => g.text.trim()).filter(Boolean);
  const posting: Record<string, unknown> = {};
  if (r.whoCanPost !== undefined) posting.whoCanPost = WHO_CODE[r.whoCanPost];
  if (r.slowMode !== undefined) posting.slowModeSeconds = SLOW_SECONDS[r.slowMode];
  if (r.allowLinks !== undefined) posting.allowLinks = r.allowLinks;
  if (r.allowMedia !== undefined) posting.allowMedia = r.allowMedia;
  if (r.allowVoice !== undefined) posting.allowVoiceNotes = r.allowVoice;
  if (r.audioRooms !== undefined) posting.whoCanStartAudio = WHO_CODE[r.audioRooms];
  if (r.quietPeriod !== undefined) posting.quietPeriodHours = QUIET_HOURS[r.quietPeriod];
  const filters: Record<string, unknown> = {};
  if (r.blocked !== undefined) filters.blockedPhrases = r.blocked;
  if (r.onMatch !== undefined) filters.whenMatched = MATCH_CODE[r.onMatch];
  if (r.autoFlag !== undefined) filters.flagRepeatedMessages = r.autoFlag;
  const strikes: Record<string, unknown> = {};
  if (r.strikeReset !== undefined) strikes.resetAfterDays = Number(r.strikeReset);
  if (r.emailMember !== undefined) strikes.emailMember = r.emailMember;
  if (r.ladder !== undefined)
    strikes.ladder = r.ladder.map((s) => (s.consequence === "mute" ? { consequence: "MUTE", muteHours: s.muteHours ?? 24 } : { consequence: s.consequence.toUpperCase() }));
  const body: Record<string, unknown> = {};
  for (const [k, v] of Object.entries({ guidelines, posting, filters, strikes })) if (Object.keys(v).length) body[k] = v;
  return body;
}

/** Each switched-on restriction counts as one rule; the strike ladder is one more. */
export const activeRules = (c: CircleSettings, published = 0) =>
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
  ].filter(Boolean).length +
  1 +
  published;

/* ---------- Chat connection ---------- */

let connection: Promise<ChatConnection> | null = null;
const connect = () => {
  connection ??= http.post(`${BASE}/chat/connect`, { schema: connectSchema }).catch((e: unknown) => {
    connection = null;
    throw e;
  });
  return connection;
};

/** Runs a Stream call, reconnecting once if the token was refused. */
async function withChat<T>(fn: (c: ChatConnection) => Promise<T>): Promise<T> {
  try {
    return await fn(await connect());
  } catch (e) {
    if (e && typeof e === "object" && "status" in e && (e.status === 401 || e.status === 403)) {
      connection = null;
      return fn(await connect());
    }
    throw e;
  }
}

/* ---------- Service ---------- */

export const innerCircleService = {
  overview: () => http.get(BASE, { schema: overviewSchema }),

  /* Members */
  listMembers: (f: IcMemberFilters) =>
    http.get(`${BASE}/members`, {
      query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, status: f.status, sort: f.sort },
      schema: memberListSchema,
    }),
  setCircleAdmin: (id: string, admin: boolean) => http.patch(`${BASE}/members/${enc(id)}/role`, { body: { role: admin ? "ADMIN" : "MEMBER" } }),
  mute: (id: string, hours: MuteHours = 24) => http.post(`${BASE}/members/${enc(id)}/mute`, { body: { hours } }),
  unmute: (id: string) => http.delete(`${BASE}/members/${enc(id)}/mute`),
  suspend: (id: string, reason: string, days?: number) => http.post(`${BASE}/members/${enc(id)}/suspend`, { body: { reason: reason.trim(), days } }),
  liftSuspension: (id: string) => http.delete(`${BASE}/members/${enc(id)}/suspend`),
  removeMember: (id: string, reason?: string) => http.post(`${BASE}/members/${enc(id)}/remove`, { body: { reason: reason?.trim() || undefined } }),
  restoreMember: (id: string) => http.post(`${BASE}/members/${enc(id)}/restore`),

  /* Strikes and defaulters */
  memberStrikes: (id: string) => http.get(`${BASE}/members/${enc(id)}/strikes`, { schema: strikesSchema(id) }),
  addStrike: (id: string, s: StrikeInput) =>
    http.post(`${BASE}/members/${enc(id)}/strikes`, {
      body: { ruleId: s.ruleId, rule: s.ruleId ? undefined : s.rule?.trim(), excerpt: s.excerpt?.trim() || undefined, note: s.note?.trim() || undefined },
      schema: strikesSchema(id),
    }),
  clearStrikes: (id: string) => http.post(`${BASE}/members/${enc(id)}/strikes/clear`),
  defaulters: () => http.get(`${BASE}/defaulters`, { query: { page: 1, pageSize: 50 }, schema: defaultersSchema }),

  /* Settings and rules: one object on screen, two endpoints */
  async settings(): Promise<CircleSettings> {
    const [p, r] = await Promise.all([http.get(`${BASE}/settings`, { schema: profileSchema }), http.get(`${BASE}/rules`, { schema: rulesSchema })]);
    return { ...p, ...r };
  },

  /** Sends only the fields given, to whichever endpoint owns them. */
  async updateSettings(patch: Partial<CircleSettings>): Promise<void> {
    const profile: Partial<CircleProfile> = {};
    const rules: Partial<CircleRules> = {};
    for (const [k, v] of Object.entries(patch)) {
      if ((PROFILE_KEYS as readonly string[]).includes(k)) (profile as Record<string, unknown>)[k] = v;
      else (rules as Record<string, unknown>)[k] = v;
    }
    const pb = await profileBody(profile);
    const rb = rulesBody(rules);
    await Promise.all([
      Object.keys(pb).length ? http.patch(`${BASE}/settings`, { body: pb }) : null,
      Object.keys(rb).length ? http.patch(`${BASE}/rules`, { body: rb }) : null,
    ]);
  },

  /* Named rules */
  namedRules: (days: 7 | 30 = 7) => http.get(`${BASE}/rules/named`, { query: { days }, schema: namedRuleListSchema }),
  addNamedRule: (r: NamedRuleInput, publish: boolean) => http.post(`${BASE}/rules/named`, { body: { ...namedRuleBody(r), publish }, schema: namedRuleSchema }),
  updateNamedRule: (id: string, r: Partial<NamedRuleInput>) => http.patch(`${BASE}/rules/named/${enc(id)}`, { body: namedRuleBody(r), schema: namedRuleSchema }),
  deleteNamedRule: (id: string) => http.delete(`${BASE}/rules/named/${enc(id)}`),
  publishNamedRule: (id: string, published: boolean) => http.post(`${BASE}/rules/named/${enc(id)}/${published ? "publish" : "unpublish"}`),
  reorderNamedRules: (ids: string[]) => http.put(`${BASE}/rules/named/order`, { body: { ids } }),

  /* Chat */
  channel: (): Promise<ChannelState> => withChat((c) => streamChat.query(c)),
  sendMessage: (input: SendMessageInput) => withChat((c) => streamChat.send(c, input)),
  react: (messageId: string, emoji: string, on: boolean) => withChat((c) => streamChat.react(c, messageId, emoji, on)),
  syncChat: () => http.post(`${BASE}/chat/sync`, { schema: syncSchema }),
  search: (q: string, next?: string) => http.get(`${BASE}/chat/search`, { query: { q, limit: 50, next }, schema: searchSchema }),
  pinnedIds: () => http.get(`${BASE}/chat/pinned`, { schema: pinnedIdsSchema }),
  pinMessage: (id: string, pinned: boolean) => (pinned ? http.post(`${BASE}/chat/messages/${enc(id)}/pin`) : http.delete(`${BASE}/chat/messages/${enc(id)}/pin`)),
  deleteMessage: (id: string) => http.delete(`${BASE}/chat/messages/${enc(id)}`),
  restoreMessage: (id: string) => http.post(`${BASE}/chat/messages/${enc(id)}/restore`),
  starred: (): Promise<SearchHit[]> => http.get(`${BASE}/chat/starred`, { query: { page: 1, pageSize: 100 }, schema: starredSchema }),
  starMessage: (id: string, starred: boolean) => (starred ? http.post(`${BASE}/chat/messages/${enc(id)}/star`) : http.delete(`${BASE}/chat/messages/${enc(id)}/star`)),
  flags: (f: { reviewed?: boolean; outcome?: FlagOutcome; check?: FlagCheck; page?: number } = {}): Promise<{ items: ChatFlag[]; total: number }> =>
    http.get(`${BASE}/chat/flags`, {
      query: { page: f.page ?? 1, pageSize: 50, reviewed: f.reviewed, outcome: f.outcome?.toUpperCase(), check: f.check ? FLAG_CHECK_CODE[f.check] : undefined },
      schema: flagListSchema,
    }),
  reviewFlag: (id: string) => http.post(`${BASE}/chat/flags/${enc(id)}/review`),

  /* Meetings */
  /** The Meetings tabs have no pager, so every page of the tab is read (100 a page). */
  async listMeetings(tab: MeetingTab | "all", q = "") {
    const { first, items } = await readAllPages((page) =>
      http.get(`${BASE}/meetings`, { query: { tab, q: q.trim() || undefined, page, pageSize: 100 }, schema: meetingListSchema })
    );
    return { ...first, items, page: 1, totalPages: 1 };
  },
  getMeeting: (id: string) => http.get(`${BASE}/meetings/${enc(id)}`, { schema: meetingSchema }),
  async createMeeting(input: MeetingInput) {
    return http.post(`${BASE}/meetings`, { body: { ...(await meetingBody(input)), publish: input.publish ?? true, notifyMembers: input.notifyMembers }, schema: meetingSchema });
  },
  async updateMeeting(id: string, input: Partial<MeetingInput>) {
    return http.patch(`${BASE}/meetings/${enc(id)}`, { body: await meetingBody(input), schema: meetingSchema });
  },
  deleteMeeting: (id: string) => http.delete(`${BASE}/meetings/${enc(id)}`),
  publishMeeting: (id: string, notifyMembers: boolean) => http.post(`${BASE}/meetings/${enc(id)}/publish`, { body: { notifyMembers } }),
  remindMeeting: (id: string, message?: string) => http.post(`${BASE}/meetings/${enc(id)}/remind`, { body: { message: message?.trim() || undefined } }),
  recordingUrl: (id: string) => http.get(`${BASE}/meetings/${enc(id)}/recording`, { schema: recordingSchema }),
  joinMeeting: (id: string) => http.post(`${BASE}/meetings/${enc(id)}/join`, { schema: joinTicketSchema }),
  endMeeting: (id: string) => http.post(`${BASE}/meetings/${enc(id)}/end`),
  cancelMeeting: (id: string, reason: string, notifyMembers: boolean) => http.post(`${BASE}/meetings/${enc(id)}/cancel`, { body: { reason: reason.trim(), notifyMembers } }),
};

function namedRuleBody(r: Partial<NamedRuleInput>) {
  return {
    name: r.name?.trim(),
    type: r.type ? RULE_TYPE_CODE[r.type] : undefined,
    memberText: r.memberText?.trim(),
    phrases: r.phrases,
    action: r.action ? RULE_ACTION_CODE[r.action] : undefined,
    countsAsStrike: r.countsAsStrike,
    showToMembers: r.showToMembers,
    notifyAdmins: r.notifyAdmins,
  };
}

async function meetingBody(m: Partial<MeetingInput>) {
  return {
    title: m.title?.trim(),
    description: m.description,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
    timezone: m.startsAt ? "Africa/Lagos" : undefined,
    recordSession: m.record,
    coverUploadId: isLocalFile(m.coverUrl) ? await uploadsService.uploadFromUrl(m.coverUrl, "EVENT_COVER") : undefined,
  };
}

export type { ChannelState, ChatMessage };
