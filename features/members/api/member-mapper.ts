import type {
  ApiAdminMemberActivityItem,
  ApiAdminMemberDetail,
  ApiAdminMemberRow,
  ApiAdminMemberSpace,
  ApiAdminMemberStats,
  SendMemberMessageInput,
} from "@/services/contracts/admin-members.contract";
import type {
  ActivityKind,
  Member,
  MemberActivity,
  MemberDetail,
  MembersOverview,
  MemberSpace,
  MemberStatus,
  MessageInput,
  PlanId,
} from "../types";

const PLAN_IDS: readonly PlanId[] = ["free", "baby", "boss", "leader"];

/** API tiers are FREE, BABY, BOSS, LEADER. */
export const toPlan = (tier?: string | null): PlanId =>
  PLAN_IDS.find((p) => p === tier?.toLowerCase()) ?? "free";

/** API statuses: active, inactive, suspended, banned. The UI type has no "banned", so it shows as suspended. */
function toStatus(status?: string | null): MemberStatus {
  const s = status?.toLowerCase();
  if (s === "inactive") return "inactive";
  if (s === "suspended" || s === "banned") return "suspended";
  return "active";
}

/** API activity kinds seen so far. Any other kind (event RSVPs, check-ins, ...) falls back to "post". */
const ACTIVITY_KIND: Readonly<Record<string, ActivityKind>> = {
  POSTED: "post",
  REPLIED: "comment",
  JOINED_SPACE: "space",
  LESSON_COMPLETED: "lesson",
  JOINED_DANG: "joined",
};

/** One entry of GET /admin/members/{id}/activity as the UI's MemberActivity. */
export function toMemberActivity(
  a: ApiAdminMemberActivityItem,
): MemberActivity {
  return {
    id: a.id,
    kind: ACTIVITY_KIND[a.kind] ?? "post",
    title: a.title,
    detail: a.detail ?? "",
    at: a.at,
  };
}

/** One space of GET /admin/members/{id}/community as the UI's MemberSpace. The API sends no per-space post count, so it shows 0. */
export function toMemberSpace(s: ApiAdminMemberSpace): MemberSpace {
  return {
    id: s.id,
    name: s.name,
    role: s.role?.toUpperCase() === "MODERATOR" ? "moderator" : "member",
    joinedAt: s.joinedAt ?? new Date(0).toISOString(),
    posts: 0,
  };
}

/**
 * Turns a row of GET /admin/members into the UI's Member.
 * The list row has no gender, job, counts or security data, so those stay empty.
 */
export function toMember(a: ApiAdminMemberRow): Member {
  const joinedAt = a.joinedAt ?? new Date(0).toISOString();
  return {
    id: a.id,
    memberId: a.memberNumber ?? a.id,
    name: a.displayName ?? "Unnamed member",
    username: a.handle ?? "",
    email: a.email ?? "",
    phone: "",
    avatarUrl: a.avatarUrl ?? undefined,
    plan: toPlan(a.tier),
    status: toStatus(a.status),
    joinedAt,
    lastActiveAt: a.lastActiveAt ?? joinedAt,
    engagement: a.engagementPercent ?? 0,
    content: 0,
    community: 0,
    location: a.city ?? "—",
    industry: "—",
    gender: "",
    dateOfBirth: "",
    timezone: "",
    jobTitle: "",
    posts: 0,
    following: 0,
    followers: 0,
    streaks: 0,
    connections: 0,
    communities: 0,
    twoFactor: false,
    passwordChangedAt: "",
    recoveryCodes: [],
    flags: {
      failedPayment: false,
      incompleteProfile: false,
      flagged: false,
      cancelled: false,
    },
  };
}

/**
 * Turns GET /admin/members/{id} into the UI's MemberDetail.
 * Not in this response, so empty for now: activity, membership history,
 * payments, sessions, businesses (each has its own endpoint or none yet).
 */
export function toMemberDetail(
  a: ApiAdminMemberDetail,
  activity: ApiAdminMemberActivityItem[] = [],
  spaces: ApiAdminMemberSpace[] = [],
): MemberDetail {
  const p = a.profile;
  const joinedAt = a.createdAt ?? new Date(0).toISOString();
  return {
    id: a.id,
    memberId: a.memberNumber ?? a.id,
    name: p?.displayName ?? "Unnamed member",
    username: p?.handle ?? "",
    email: a.authIdentity?.email ?? "",
    phone: a.authIdentity?.phone ?? "",
    avatarUrl: p?.avatarUrl ?? undefined,
    plan: toPlan(p?.membershipTier),
    status: toStatus(a.status),
    joinedAt,
    lastActiveAt: a.lastActiveAt ?? joinedAt,
    engagement: a.engagement?.percent ?? 0,
    content: a.engagement?.breakdown?.content?.percent ?? 0,
    community: a.engagement?.breakdown?.community?.percent ?? 0,
    location: [p?.city, p?.country].filter(Boolean).join(", ") || "—",
    industry: p?.industry ?? "—",
    gender: "",
    dateOfBirth: "",
    timezone: p?.timezone ?? "",
    jobTitle: "",
    posts: a.counts?.posts ?? 0,
    following: a.counts?.following ?? 0,
    followers: a.counts?.followers ?? 0,
    streaks: a.streak?.currentStreak ?? 0,
    connections: a.counts?.connections ?? 0,
    communities: a.counts?.spaces ?? 0,
    twoFactor: a.authIdentity?.twoFactorEnabled ?? false,
    passwordChangedAt: "",
    recoveryCodes: [],
    flags: {
      failedPayment: false,
      incompleteProfile: false,
      flagged: false,
      cancelled: false,
    },
    activity: activity.map(toMemberActivity),
    membershipHistory: [],
    payments: [],
    sessions: [],
    spaces: spaces.map(toMemberSpace),
    businesses: [],
    // `subscriptions` was empty in the only response seen, so its shape is unknown.
    currentPeriod: { start: joinedAt, end: joinedAt },
    startedAt: joinedAt,
  };
}

/**
 * Turns GET /admin/members/stats into the Overview screen's data, minus the growth chart
 * and the update time (the API sends neither). The API sends no "incomplete profiles" or
 * "cancelled" counts, so those two show 0. The API doesn't name its comparison period, so
 * the trend label is "vs last month".
 */
export function toOverviewStats(
  s: ApiAdminMemberStats,
): Omit<MembersOverview, "growth" | "updatedAt"> {
  const trend = (c: { changePercent?: number | null }) => ({
    changePercent: c.changePercent ?? 0,
    periodLabel: "vs last month",
  });
  const inTier = (plan: PlanId) =>
    s.tiers
      .filter((t) => toPlan(t.tier) === plan)
      .reduce((sum, t) => sum + t.count, 0);
  return {
    totalMembers: {
      value: s.cards.totalMembers.value,
      trend: trend(s.cards.totalMembers),
    },
    activeMembers: {
      value: s.cards.activeMembers.value,
      trend: trend(s.cards.activeMembers),
    },
    revenue: {
      value: s.cards.membershipRevenue.value,
      trend: trend(s.cards.membershipRevenue),
    },
    expiringSoon: {
      value: s.cards.expiringSoon.value,
      trend: trend(s.cards.expiringSoon),
    },
    distribution: PLAN_IDS.map((plan) => ({ plan, count: inTier(plan) })),
    attention: {
      failedPayments: s.needsAttention?.failedPayments ?? 0,
      incompleteProfiles: 0,
      flagged: s.needsAttention?.flagged ?? 0,
      cancelled: 0,
    },
  };
}

const CHANNEL = {
  "in-app": "IN_APP",
  email: "EMAIL",
  both: "BOTH",
} as const satisfies Record<
  MessageInput["channel"],
  SendMemberMessageInput["channel"]
>;

const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/** The editor produces HTML; the API wants plain text with line breaks kept. */
function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITIES[e] ?? e)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * The Message drawer's input as the API's request body.
 * The attachment is not handled here: it has to be uploaded first, so `membersService.sendMessage` does that.
 */
export function toMessageInput(input: MessageInput): SendMemberMessageInput {
  return {
    channel: CHANNEL[input.channel],
    subject: input.subject,
    body: htmlToText(input.body),
  };
}
