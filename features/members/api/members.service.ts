import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { buildDetail, GROWTH, memberStore, PLANS } from "../data/mock";
import type {
  AttentionFilter,
  Member,
  MemberDetail,
  MemberFilters,
  MemberList,
  MembersOverview,
  MemberStatus,
  MessageInput,
  NewMemberInput,
  PlanId,
} from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const TREND = { changePercent: 8.4, periodLabel: "vs last month" };
/** Sessions revoked this session (mock detail is rebuilt on every read). */
const revoked = new Map<string, Set<string>>();

function find(id: string): { member: Member; index: number } {
  const index = memberStore.findIndex((m) => m.id === id);
  const member = memberStore[index];
  if (!member) throw new ApiError(404, "Member not found");
  return { member, index };
}

const ATTENTION: Record<AttentionFilter, (m: Member) => boolean> = {
  "failed-payments": (m) => m.flags.failedPayment,
  "incomplete-profiles": (m) => m.flags.incompleteProfile,
  flagged: (m) => m.flags.flagged,
  cancelled: (m) => m.flags.cancelled,
};

/** Amount billed per month, for revenue roll-ups. */
export function monthlyValue(plan: PlanId): number {
  const p = PLANS[plan];
  return p.interval === "year" ? p.price / 12 : p.price;
}

export const membersService = {
  async overview(range: { from: string; to: string }): Promise<MembersOverview> {
    if (!isMockMode) return apiRequest<MembersOverview>("/members/overview", { query: range });
    await delay();
    const active = memberStore.filter((m) => m.status === "active");
    return {
      totalMembers: { value: memberStore.length, trend: TREND },
      activeMembers: { value: active.length, trend: TREND },
      revenue: { value: Math.round(active.reduce((sum, m) => sum + monthlyValue(m.plan), 0)), trend: TREND },
      expiringSoon: { value: memberStore.filter((m) => m.flags.cancelled || m.flags.failedPayment).length, trend: TREND },
      growth: GROWTH,
      distribution: (["free", "boss", "baby", "leader"] as PlanId[]).map((plan) => ({ plan, count: memberStore.filter((m) => m.plan === plan).length })),
      attention: {
        failedPayments: memberStore.filter(ATTENTION["failed-payments"]).length,
        incompleteProfiles: memberStore.filter(ATTENTION["incomplete-profiles"]).length,
        flagged: memberStore.filter(ATTENTION.flagged).length,
        cancelled: memberStore.filter(ATTENTION.cancelled).length,
      },
      updatedAt: new Date().toISOString(),
    };
  },

  async list(f: MemberFilters): Promise<MemberList> {
    if (!isMockMode) return apiRequest<MemberList>("/members", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const matching = memberStore.filter(
      (m) =>
        (!q || m.name.toLowerCase().includes(q) || m.username.toLowerCase().includes(q) || m.memberId.toLowerCase().includes(q) || m.email.includes(q)) &&
        (!f.attention || ATTENTION[f.attention](m))
    );
    const count = (s: MemberStatus) => matching.filter((m) => m.status === s).length;
    const rows = matching
      .filter((m) => f.status === "all" || m.status === f.status)
      .sort((a, b) => {
        if (f.sort === "engagement") return b.engagement - a.engagement;
        if (f.sort === "name") return a.name.localeCompare(b.name);
        return f.sort === "newest" ? b.joinedAt.localeCompare(a.joinedAt) : a.joinedAt.localeCompare(b.joinedAt);
      });
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize).map((m) => ({ ...m })),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      counts: { all: matching.length, active: count("active"), inactive: count("inactive"), suspended: count("suspended") },
    };
  },

  async get(id: string): Promise<MemberDetail> {
    if (!isMockMode) return apiRequest<MemberDetail>(`/members/${id}`);
    await delay(250);
    const { member, index } = find(id);
    const detail = buildDetail({ ...member }, index);
    const gone = revoked.get(id);
    return gone ? { ...detail, sessions: detail.sessions.filter((s) => !gone.has(s.id)) } : detail;
  },

  async create(input: NewMemberInput): Promise<Member> {
    if (!isMockMode) return apiRequest<Member>("/members", { method: "POST", body: input });
    await delay(400);
    if (memberStore.some((m) => m.email.toLowerCase() === input.email.toLowerCase()))
      throw new ApiError(409, "A member with this email already exists.");
    const template = memberStore[0]!;
    const n = memberStore.length + 1;
    const created: Member = {
      ...template,
      id: `m${Date.now()}`,
      memberId: `MEM-${String(2000 + n).padStart(6, "0")}`,
      name: input.name,
      username: input.email.split("@")[0] ?? input.name.toLowerCase(),
      email: input.email,
      phone: "",
      avatarUrl: undefined,
      plan: input.plan,
      status: "active",
      joinedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      engagement: 0,
      posts: 0,
      following: 0,
      followers: 0,
      streaks: 0,
      connections: 0,
      communities: 0,
      flags: { failedPayment: false, incompleteProfile: true, flagged: false, cancelled: false },
    };
    memberStore.unshift(created);
    return created;
  },

  /** Bulk import from CSV rows; skips rows whose email already exists. */
  async import(rows: NewMemberInput[]): Promise<{ added: number; skipped: number }> {
    if (!isMockMode) return apiRequest("/members/import", { method: "POST", body: { rows } });
    let added = 0;
    let skipped = 0;
    for (const row of rows) {
      try {
        await this.create(row);
        added += 1;
      } catch {
        skipped += 1;
      }
    }
    return { added, skipped };
  },

  async setStatus(id: string, status: MemberStatus): Promise<Member> {
    if (!isMockMode) return apiRequest<Member>(`/members/${id}/status`, { method: "PATCH", body: { status } });
    await delay(350);
    const { member } = find(id);
    member.status = status;
    return { ...member };
  },

  async changePlan(id: string, plan: PlanId): Promise<Member> {
    if (!isMockMode) return apiRequest<Member>(`/members/${id}/plan`, { method: "PATCH", body: { plan } });
    await delay(450);
    const { member } = find(id);
    member.plan = plan;
    return { ...member };
  },

  async sendMessage(id: string, input: MessageInput): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/members/${id}/messages`, { method: "POST", body: input });
    await delay(500);
    find(id);
  },

  async warn(id: string, reason: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/members/${id}/warnings`, { method: "POST", body: { reason } });
    await delay(350);
    find(id).member.flags.flagged = true;
  },

  async resetPassword(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/members/${id}/password-reset`, { method: "POST" });
    await delay(350);
    find(id);
  },

  async setTwoFactor(id: string, enabled: boolean): Promise<Member> {
    if (!isMockMode) return apiRequest<Member>(`/members/${id}/two-factor`, { method: "PATCH", body: { enabled } });
    await delay(350);
    const { member } = find(id);
    member.twoFactor = enabled;
    return { ...member };
  },

  async revokeSession(id: string, sessionId: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/members/${id}/sessions/${sessionId}`, { method: "DELETE" });
    await delay(300);
    find(id);
    revoked.set(id, new Set([...(revoked.get(id) ?? []), sessionId]));
  },
};
