import type {
  ApiAdminMemberDetail,
  ApiAdminMemberRow,
} from "@/services/contracts/admin-members.contract";
import type { Member, MemberDetail, MemberStatus, PlanId } from "../types";

const PLAN_IDS: readonly PlanId[] = ["free", "baby", "boss", "leader"];

/** API tiers are FREE, BABY, BOSS, LEADER. */
const toPlan = (tier?: string | null): PlanId =>
  PLAN_IDS.find((p) => p === tier?.toLowerCase()) ?? "free";

/** API statuses: active, inactive, suspended, banned. The UI type has no "banned", so it shows as suspended. */
function toStatus(status?: string | null): MemberStatus {
  const s = status?.toLowerCase();
  if (s === "inactive") return "inactive";
  if (s === "suspended" || s === "banned") return "suspended";
  return "active";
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
 * Not in this response, so empty for now: activity, spaces, membership history,
 * payments, sessions, businesses (each has its own endpoint or none yet).
 */
export function toMemberDetail(a: ApiAdminMemberDetail): MemberDetail {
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
    activity: [],
    membershipHistory: [],
    payments: [],
    sessions: [],
    spaces: [],
    businesses: [],
    // `subscriptions` was empty in the only response seen, so its shape is unknown.
    currentPeriod: { start: joinedAt, end: joinedAt },
    startedAt: joinedAt,
  };
}
