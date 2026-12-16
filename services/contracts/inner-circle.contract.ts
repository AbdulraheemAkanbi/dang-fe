import { z } from "zod";
import type {
  ChatAuthor,
  ChatFlag,
  CircleSettings,
  DefaultKind,
  Defaulter,
  FlagCheck,
  IcMember,
  IcMemberList,
  IcOverview,
  JoinTicket,
  LadderStep,
  Meeting,
  MeetingList,
  MeetingStatus,
  MeetingTab,
  MemberStrikes,
  NamedRule,
  NamedRuleAction,
  NamedRuleType,
  OnMatch,
  QuietPeriod,
  SearchHit,
  SlowMode,
  Strike,
  StrikeConsequence,
  StrikeReset,
  WhoCanPost,
} from "@/features/inner-circle/types";
import type { MemberStatus } from "@/features/members/types";
import { at, body, bool, countsOf, facet, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/inner-circle/*`. Swagger documents the request bodies but no responses, so
 * every response is read with tolerant normalisers (likely field names, `{ items | data }` pages,
 * UPPER_CASE enums) into the screens' own types. Tighten once real payloads have been seen.
 */

type Obj = Record<string, unknown>;

const lower = (v: string | undefined) => v?.toLowerCase().replace(/[\s-]+/g, "_");
const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();
const flip = <K extends string, V extends string>(r: Record<K, V>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [v, k])) as Record<V, K>;

/* ---------- People ---------- */

function name(v: unknown, fallback = "A member"): string {
  return (
    str(v, "displayName", "name", "fullName", "profile.displayName", "user.profile.displayName", "user.displayName", "user.name", "member.displayName", "member.name") ??
    fallback
  );
}
const avatar = (v: unknown) => str(v, "avatarUrl", "image", "photoUrl", "profile.avatarUrl", "user.avatarUrl", "user.profile.avatarUrl", "user.image", "member.avatarUrl");

export function toAuthor(v: unknown): ChatAuthor {
  const role = (str(v, "role", "user.role", "circleRole", "member.role") ?? "").toUpperCase();
  return {
    id: str(v, "userId", "user.id", "authorId", "author.id", "id") ?? "",
    name: name(isObj(v) && isObj(v.author) ? v.author : isObj(v) && isObj(v.user) ? v.user : v),
    avatarUrl: avatar(isObj(v) && isObj(v.author) ? v.author : v),
    isAdmin: /ADMIN|MODERATOR|OWNER|STAFF/.test(role) || bool(v, "isAdmin", "user.isAdmin", "author.isAdmin") === true,
  };
}

/* ---------- Meetings ---------- */

const MEETING_STATUS: Record<string, MeetingStatus> = {
  LIVE: "live",
  UPCOMING: "upcoming",
  SCHEDULED: "upcoming",
  PUBLISHED: "upcoming",
  PAST: "past",
  ENDED: "past",
  COMPLETED: "past",
  DRAFT: "draft",
  DRAFTS: "draft",
  CANCELLED: "cancelled",
  CANCELED: "cancelled",
};

export function toMeeting(v: unknown): Meeting {
  const o = body(v);
  const host = at(o, "host") ?? at(o, "hostUser");
  const startsAt = iso(o, "startsAt", "startAt", "scheduledFor", "start");
  const endsAt = iso(o, "endsAt", "endAt", "end");
  let status = MEETING_STATUS[(str(o, "status", "state", "tab") ?? "").toUpperCase()];
  if (!status) {
    const now = Date.now();
    status = new Date(endsAt).getTime() < now ? "past" : new Date(startsAt).getTime() <= now ? "live" : "upcoming";
  }
  const interestedRows = rows(o, "interested", "interestedMembers", "reminders", "attendees");
  return {
    id: str(o, "id", "meetingId") ?? "",
    title: str(o, "title", "name") ?? "Untitled session",
    description: str(o, "description", "about") ?? "",
    hostId: str(o, "hostId", "host.id", "host.userId"),
    hostName: isObj(host) ? name(host, "DANG") : (str(o, "hostName") ?? "DANG"),
    hostAvatarUrl: isObj(host) ? avatar(host) : undefined,
    speakerIds: rows(o, "speakerIds", "speakers").map((s) => (typeof s === "string" ? s : (str(s, "userId", "id") ?? ""))).filter(Boolean),
    startsAt,
    endsAt,
    timezone: str(o, "timezone", "timeZone") ?? "Africa/Lagos",
    status,
    interested: num(o, "interestedCount", "interested", "remindersCount", "reminderCount", "counts.interested", "attendeesCount") ?? interestedRows.length,
    interestedAvatars: [...rows(o, "interestedAvatars", "avatars"), ...interestedRows]
      .map((x) => (typeof x === "string" ? x : avatar(x)))
      .filter((x): x is string => Boolean(x))
      .slice(0, 3),
    listening: num(o, "listening", "listeningCount", "participants", "participantCount", "live.listening"),
    record: bool(o, "recordSession", "record", "recordingEnabled") ?? false,
    hasRecording: bool(o, "hasRecording", "recordingAvailable") ?? Boolean(str(o, "recordingId", "recording.id")),
    shareUrl: str(o, "shareUrl", "shareLink", "link", "url"),
    coverUrl: str(o, "coverUrl", "cover.url", "coverImageUrl"),
    cancelReason: str(o, "cancelReason", "cancellationReason"),
  };
}

export const meetingSchema = z.unknown().transform((v) => toMeeting(v));

const TABS: readonly MeetingTab[] = ["live", "upcoming", "past", "drafts", "cancelled"];

export const meetingListSchema = z.unknown().transform((v): MeetingList => {
  const items = rows(v, "meetings").map(toMeeting);
  const c = countsOf(facet(v, "tabCounts", "counts", "tabs"), (k) => lower(k) ?? k);
  const counts = Object.fromEntries(TABS.map((t) => [t, c[t] ?? (t === "drafts" ? c.draft : undefined) ?? 0])) as Record<MeetingTab, number>;
  const p = pageInfo(v, items.length);
  return { items, counts: { ...counts, all: c.all ?? TABS.reduce((s, t) => s + counts[t], 0) }, page: p.page, totalPages: p.totalPages };
});

export const joinTicketSchema = z.unknown().transform((v): JoinTicket => {
  const o = body(v);
  return { url: str(o, "roomUrl", "url", "room.url", "joinUrl"), token: str(o, "token", "meetingToken", "ownerToken") };
});

export const recordingSchema = z.unknown().transform((v) => str(body(v), "url", "downloadUrl", "link", "download_link"));

/* ---------- Overview ---------- */

export const overviewSchema = z.unknown().transform((v): IcOverview => {
  const o = body(v);
  const circle = at(o, "circle") ?? o;
  const members = num(o, "members.total", "memberCounts.total", "memberCounts.all", "counts.members", "members", "totalMembers") ?? 0;
  const upcoming = rows(o, "next", "nextSessions", "upcoming", "sessions.next", "meetings.next").map(toMeeting);
  const sessionsUpcoming = num(o, "sessions.upcoming", "sessionCounts.upcoming", "meetings.upcoming", "upcomingSessions") ?? upcoming.length;
  const live = num(o, "sessions.live", "sessionCounts.live", "meetings.live") ?? 0;
  const strikes = num(o, "strikes.last7Days", "strikes.last7d", "strikes7d", "strikesLast7Days", "strikes.total", "strikes") ?? 0;
  const active = num(o, "members.active", "memberCounts.active");
  const pending = num(o, "members.pending", "memberCounts.pending", "pendingApplications", "applications.pending");
  const suspended = num(o, "members.suspended", "memberCounts.suspended");
  return {
    name: str(circle, "name", "title") ?? "Inner Circle",
    spaceId: str(o, "spaceId", "circle.spaceId", "space.id"),
    members,
    upcoming: upcoming.slice(0, 3),
    stats: [
      { id: "members", label: "Total Members", value: members, hint: active !== undefined ? `${active.toLocaleString("en-NG")} active` : undefined },
      { id: "sessions", label: "Upcoming Sessions", value: sessionsUpcoming, hint: live ? `${live} live now` : undefined },
      { id: "strikes", label: "Strikes (7 days)", value: strikes },
      pending !== undefined
        ? { id: "pending", label: "Waiting to Join", value: pending }
        : { id: "pending", label: "Suspended", value: suspended ?? 0 },
    ],
  };
});

/* ---------- Members ---------- */

function memberStatus(o: unknown): MemberStatus {
  const s = (str(o, "status", "circleStatus") ?? "").toUpperCase();
  if (/SUSPEND|BANN/.test(s) || bool(o, "suspended", "isSuspended", "circleSuspended") === true) return "suspended";
  if (s === "INACTIVE") return "inactive";
  if (s === "ACTIVE") return "active";
  const last = str(o, "lastActiveAt", "lastSeenAt");
  return last && Date.now() - new Date(last).getTime() > 30 * 86_400_000 ? "inactive" : "active";
}

export function toIcMember(v: unknown): IcMember {
  const o = body(v);
  const user = at(o, "user") ?? at(o, "member") ?? o;
  const id = str(o, "userId", "user.id", "member.id", "id") ?? "";
  const muted = str(o, "mutedUntil", "mute.until", "muteEndsAt");
  const role = (str(o, "role", "circleRole") ?? "").toUpperCase();
  let engagement = num(o, "engagement", "engagementScore", "engagementPercent") ?? 0;
  if (engagement > 0 && engagement <= 1) engagement = Math.round(engagement * 100);
  return {
    id,
    memberId: str(o, "memberId", "memberCode", "code", "user.memberId", "publicId") ?? id.slice(0, 8).toUpperCase(),
    name: name(user),
    username: (str(user, "handle", "username", "profile.handle") ?? "").replace(/^@/, ""),
    avatarUrl: avatar(user),
    joinedAt: iso(o, "joinedAt", "approvedAt", "createdAt"),
    lastActiveAt: str(o, "lastActiveAt", "lastSeenAt", "user.lastActiveAt"),
    engagement: Math.max(0, Math.min(100, Math.round(engagement))),
    status: memberStatus(o),
    circleAdmin: role === "ADMIN" || bool(o, "isAdmin", "circleAdmin") === true,
    mutedUntil: muted && new Date(muted).getTime() > Date.now() ? muted : undefined,
    strikes: num(o, "strikes.active", "strikes.count", "activeStrikes", "strikeCount", "strikes") ?? 0,
  };
}

export const memberListSchema = z.unknown().transform((v): IcMemberList => {
  const items = rows(v, "members").map(toIcMember);
  const c = countsOf(facet(v, "statusCounts", "counts", "tabs"), (k) => lower(k) ?? k);
  const p = pageInfo(v, items.length);
  const counts = { active: c.active ?? 0, inactive: c.inactive ?? 0, suspended: c.suspended ?? 0 };
  return { ...p, items, counts: { ...counts, all: c.all ?? p.totalItems } };
});

/* ---------- Strikes and defaulters ---------- */

function consequenceOf(v: string | undefined): StrikeConsequence {
  const s = (v ?? "").toUpperCase();
  if (/REMOV/.test(s)) return "removed";
  if (/MUTE/.test(s)) return "muted";
  return "warning";
}

function toStrike(v: unknown, i: number): Strike {
  return {
    id: str(v, "id") ?? `strike-${i}`,
    rule: str(v, "rule", "ruleName", "rule.name") ?? "Circle rule",
    quote: str(v, "excerpt", "quote", "message"),
    note: str(v, "note"),
    at: iso(v, "createdAt", "issuedAt", "at"),
    consequence: consequenceOf(str(v, "consequence", "outcome", "action")),
    cleared: bool(v, "cleared", "isCleared") ?? Boolean(str(v, "clearedAt")),
  };
}

export const strikesSchema = (userId: string) =>
  z.unknown().transform((v): MemberStrikes => {
    const o = body(v);
    const strikes = rows(o, "history", "strikes", "items").map(toStrike).sort((a, b) => b.at.localeCompare(a.at));
    const member = toIcMember(at(o, "member") ?? at(o, "user") ?? o);
    const active = num(o, "active", "count", "activeCount", "current", "strikes.active") ?? strikes.filter((s) => !s.cleared).length;
    const muted = str(o, "mutedUntil", "mute.until", "mute.endsAt");
    return {
      member: { ...member, id: member.id || userId, strikes: active, mutedUntil: muted && new Date(muted).getTime() > Date.now() ? muted : member.mutedUntil },
      strikes,
      active,
      max: num(o, "max", "of", "ladderLength", "limit") ?? 3,
      summary: str(o, "summary", "label", "text"),
      resetsAt: str(o, "resetsAt", "resetAt", "resets"),
    };
  });

function defaultKind(v: string | undefined): DefaultKind {
  const s = (v ?? "").toUpperCase();
  if (/REMOV/.test(s)) return "removed";
  if (/MUTE/.test(s)) return "muted";
  return "warned";
}

export interface DefaultersPage {
  items: Defaulter[];
  counts: Record<DefaultKind, number>;
}

export const defaultersSchema = z.unknown().transform((v): DefaultersPage => {
  const items = rows(v, "cases", "latest", "defaulters").map((d, i): Defaulter => {
    const user = at(d, "member") ?? at(d, "user") ?? d;
    const kind = defaultKind(str(d, "consequence", "kind", "action", "outcome", "type"));
    return {
      id: str(d, "id") ?? `d-${i}`,
      memberId: str(d, "userId", "memberId", "member.id", "user.id") ?? "",
      name: name(user),
      avatarUrl: avatar(user),
      kind,
      detail: str(d, "rule", "ruleName", "detail", "reason") ?? (kind === "removed" ? "Removed from the circle" : kind === "muted" ? "Muted" : "Warned"),
      at: iso(d, "createdAt", "at", "issuedAt"),
    };
  });
  const c = countsOf(facet(v, "counts", "totals", "summary"), (k) => defaultKind(k));
  return { items, counts: { warned: c.warned ?? 0, muted: c.muted ?? 0, removed: c.removed ?? 0 } };
});

/* ---------- Settings and rules ---------- */

export const PRIVACY_CODE = { private: "APPROVAL_REQUIRED", invite: "INVITE_ONLY" } as const;
export const WHO_CODE: Record<WhoCanPost, "ALL_MEMBERS" | "ADMINS_AND_HOSTS" | "ADMINS"> = { all: "ALL_MEMBERS", admins_hosts: "ADMINS_AND_HOSTS", admins: "ADMINS" };
export const SLOW_SECONDS: Record<SlowMode, 0 | 10 | 30 | 60 | 300> = { off: 0, "10s": 10, "30s": 30, "1m": 60, "5m": 300 };
export const QUIET_HOURS: Record<QuietPeriod, 0 | 24 | 72 | 168> = { none: 0, "24h": 24, "3d": 72, "7d": 168 };
export const MATCH_CODE: Record<OnMatch, "HIDE_AND_NOTIFY" | "HIDE_QUIETLY" | "POST_AND_FLAG"> = { hide_notify: "HIDE_AND_NOTIFY", hide: "HIDE_QUIETLY", flag: "POST_AND_FLAG" };
const WHO_OF = flip(WHO_CODE);
const SLOW_OF = Object.fromEntries(Object.entries(SLOW_SECONDS).map(([k, s]) => [s, k])) as Record<number, SlowMode>;
const QUIET_OF = Object.fromEntries(Object.entries(QUIET_HOURS).map(([k, s]) => [s, k])) as Record<number, QuietPeriod>;
const MATCH_OF = flip(MATCH_CODE);

export type CircleProfile = Pick<CircleSettings, "name" | "tagline" | "photoUrl" | "privacy" | "canSendMedia" | "canStartAudio" | "canInvite" | "showMemberList">;
export type CircleRules = Omit<CircleSettings, keyof CircleProfile>;

export const profileSchema = z.unknown().transform((v): CircleProfile => {
  const o = body(v);
  const perms = at(o, "permissions") ?? at(o, "memberPermissions") ?? o;
  return {
    name: str(o, "name") ?? "Inner Circle",
    tagline: str(o, "tagline", "description") ?? "",
    photoUrl: str(o, "photoUrl", "photo.url", "imageUrl", "avatarUrl"),
    privacy: str(o, "privacy")?.toUpperCase() === "INVITE_ONLY" ? "invite" : "private",
    canSendMedia: bool(perms, "membersCanSendMedia", "canSendMedia", "sendMedia") ?? true,
    canStartAudio: bool(perms, "membersCanStartAudio", "canStartAudio", "startAudio") ?? false,
    canInvite: bool(perms, "membersCanInvite", "canInvite", "invite") ?? false,
    showMemberList: bool(perms, "membersCanSeeMembers", "canSeeMembers", "seeMembers") ?? true,
  };
});

const strList = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => (typeof x === "string" ? x : (str(x, "text", "phrase", "value") ?? ""))).filter(Boolean);

export const rulesSchema = z.unknown().transform((v): CircleRules => {
  const o = body(v);
  const g = at(o, "guidelines") ?? {};
  const p = at(o, "posting") ?? {};
  const f = at(o, "filters") ?? {};
  const s = at(o, "strikes") ?? {};
  const ladder = rows(s, "ladder").map(
    (step): LadderStep => {
      const c = (str(step, "consequence") ?? "").toUpperCase();
      return { consequence: c === "REMOVAL" ? "removal" : c === "MUTE" ? "mute" : "warning", muteHours: num(step, "muteHours") };
    }
  );
  return {
    guidelinesOn: bool(g, "enabled") ?? true,
    requireAccept: bool(g, "mustAccept") ?? false,
    guidelines: strList(at(g, "items")).map((text, i) => ({ id: `g${i}-${text.slice(0, 24)}`, text })),
    whoCanPost: WHO_OF[str(p, "whoCanPost") as keyof typeof WHO_OF] ?? "all",
    slowMode: SLOW_OF[num(p, "slowModeSeconds") ?? 0] ?? "off",
    allowLinks: bool(p, "allowLinks") ?? true,
    allowMedia: bool(p, "allowMedia") ?? true,
    allowVoice: bool(p, "allowVoiceNotes") ?? true,
    audioRooms: WHO_OF[str(p, "whoCanStartAudio") as keyof typeof WHO_OF] ?? "admins_hosts",
    quietPeriod: QUIET_OF[num(p, "quietPeriodHours") ?? 0] ?? "none",
    blocked: strList(at(f, "blockedPhrases")),
    onMatch: MATCH_OF[str(f, "whenMatched") as keyof typeof MATCH_OF] ?? "hide_notify",
    autoFlag: bool(f, "flagRepeatedMessages") ?? true,
    strikeReset: String(num(s, "resetAfterDays") ?? 30) as StrikeReset,
    emailMember: bool(s, "emailMember") ?? true,
    ladder: ladder.length ? ladder : [{ consequence: "warning" }, { consequence: "mute", muteHours: 24 }, { consequence: "removal" }],
  };
});

/* ---------- Named rules ---------- */

export const RULE_TYPE_CODE: Record<NamedRuleType, string> = { guideline: "GUIDELINE", posting_limit: "POSTING_LIMIT", word_filter: "WORD_FILTER", media_rule: "MEDIA_RULE" };
export const RULE_ACTION_CODE: Record<NamedRuleAction, string> = { block_and_warn: "BLOCK_AND_WARN", block_quietly: "BLOCK_QUIETLY", post_and_flag: "POST_AND_FLAG" };
const TYPE_OF = flip(RULE_TYPE_CODE);
const ACTION_OF = flip(RULE_ACTION_CODE);

function toNamedRule(v: unknown): NamedRule {
  const o = body(v);
  const a = at(o, "activity") ?? at(o, "stats") ?? {};
  const status = (str(o, "status") ?? "").toUpperCase();
  return {
    id: str(o, "id") ?? "",
    name: str(o, "name", "title") ?? "Untitled rule",
    type: TYPE_OF[(str(o, "type") ?? "").toUpperCase()] ?? "guideline",
    memberText: str(o, "memberText", "description") ?? "",
    phrases: strList(at(o, "phrases")),
    action: ACTION_OF[(str(o, "action") ?? "").toUpperCase()] ?? "block_and_warn",
    countsAsStrike: bool(o, "countsAsStrike") ?? true,
    showToMembers: bool(o, "showToMembers") ?? true,
    notifyAdmins: bool(o, "notifyAdmins") ?? false,
    published: status ? status === "PUBLISHED" : (bool(o, "published", "isPublished") ?? Boolean(str(o, "publishedAt"))),
    activity: {
      blocked: num(a, "blocked") ?? 0,
      flagged: num(a, "flagged") ?? 0,
      warned: num(a, "warned") ?? 0,
      muted: num(a, "muted") ?? 0,
      removed: num(a, "removed") ?? 0,
    },
  };
}

export const namedRuleSchema = z.unknown().transform((v) => toNamedRule(v));
export const namedRuleListSchema = z.unknown().transform((v) => rows(v, "rules", "named").map(toNamedRule));

/* ---------- Chat (REST side) ---------- */

export interface ChatConnection {
  apiKey: string;
  userId: string;
  token: string;
  channelType: string;
  channelId: string;
}

export const connectSchema = z.unknown().transform((v): ChatConnection => {
  const o = body(v);
  return {
    apiKey: str(o, "apiKey", "key") ?? "",
    userId: str(o, "userId", "user.id") ?? "",
    token: str(o, "token", "userToken") ?? "",
    channelType: str(o, "channelType", "channel.type") ?? "messaging",
    channelId: str(o, "channelId", "channel.id") ?? "",
  };
});

export const syncSchema = z.unknown().transform((v) => {
  const o = body(v);
  return { added: num(o, "added") ?? 0, removed: num(o, "removed") ?? 0 };
});

function toHit(v: unknown): SearchHit {
  const m = at(v, "message") ?? v;
  return {
    id: str(m, "id", "messageId") ?? "",
    author: toAuthor(at(m, "user") ?? at(m, "author") ?? m),
    body: str(m, "text", "body") ?? "",
    at: iso(m, "createdAt", "created_at", "at"),
    starred: bool(v, "starred", "isStarred") ?? bool(m, "starred") ?? false,
  };
}

export const searchSchema = z.unknown().transform((v) => ({ items: rows(v, "results", "messages").map(toHit), next: str(v, "next") }));
export const starredSchema = z.unknown().transform((v) => rows(v, "starred", "messages").map(toHit));
export const pinnedIdsSchema = z.unknown().transform((v) => rows(v, "pinned", "messages").map((m) => str(at(m, "message") ?? m, "id", "messageId") ?? "").filter(Boolean));

const CHECK_OF: Record<string, FlagCheck> = { LINK: "link", MEDIA: "media", VOICE_NOTE: "voice_note", BLOCKED_PHRASE: "blocked_phrase", REPEATED: "repeated" };
export const FLAG_CHECK_CODE = flip(CHECK_OF);

function toFlag(v: unknown): ChatFlag {
  const o = v as Obj;
  return {
    id: str(o, "id") ?? "",
    messageId: str(o, "messageId", "message.id"),
    author: toAuthor(at(o, "user") ?? at(o, "author") ?? at(o, "member") ?? o),
    body: str(o, "text", "body", "excerpt", "message.text") ?? "",
    outcome: (str(o, "outcome") ?? "").toUpperCase() === "BLOCKED" ? "blocked" : "flagged",
    check: CHECK_OF[(str(o, "check", "reason") ?? "").toUpperCase()] ?? "blocked_phrase",
    matched: str(o, "matched", "phrase", "rule.name", "ruleName"),
    at: iso(o, "createdAt", "at"),
    reviewed: bool(o, "reviewed", "isReviewed") ?? Boolean(str(o, "reviewedAt")),
  };
}

export const flagListSchema = z.unknown().transform((v) => {
  const items = rows(v, "flags").map(toFlag);
  return { items, total: pageInfo(v, items.length).totalItems };
});
