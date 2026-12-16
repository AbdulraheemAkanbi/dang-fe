import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { GROWTH, memberStore, PLANS } from "../data/mock";
import { adminMembersService } from "@/services/admin-members.service";
import { toMember, toMemberDetail } from "./member-mapper";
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
  MemberSort,
} from "../types";

const delay = (ms = 300): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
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

/** The UI's sort names, as the API calls them. */
const SORT = {
  newest: "joined_desc",
  oldest: "joined_asc",
  engagement: "engagement",
  name: "name",
} as const satisfies Record<MemberSort, string>;

export const membersService = {
  async overview(range: {
    from: string;
    to: string;
  }): Promise<MembersOverview> {
    if (!isMockMode)
      return apiRequest<MembersOverview>("/members/overview", { query: range });
    await delay();
    const active = memberStore.filter((m) => m.status === "active");
    return {
      totalMembers: { value: memberStore.length, trend: TREND },
      activeMembers: { value: active.length, trend: TREND },
      revenue: {
        value: Math.round(
          active.reduce((sum, m) => sum + monthlyValue(m.plan), 0),
        ),
        trend: TREND,
      },
      expiringSoon: {
        value: memberStore.filter(
          (m) => m.flags.cancelled || m.flags.failedPayment,
        ).length,
        trend: TREND,
      },
      growth: GROWTH,
      distribution: (["free", "boss", "baby", "leader"] as PlanId[]).map(
        (plan) => ({
          plan,
          count: memberStore.filter((m) => m.plan === plan).length,
        }),
      ),
      attention: {
        failedPayments: memberStore.filter(ATTENTION["failed-payments"]).length,
        incompleteProfiles: memberStore.filter(ATTENTION["incomplete-profiles"])
          .length,
        flagged: memberStore.filter(ATTENTION.flagged).length,
        cancelled: memberStore.filter(ATTENTION.cancelled).length,
      },
      updatedAt: new Date().toISOString(),
    };
  },

  async list(f: MemberFilters): Promise<MemberList> {
    // `attention` has no matching API parameter yet, so it is not sent.
    const page = await adminMembersService.listMembers({
      page: f.page,
      pageSize: f.pageSize,
      q: f.search.trim() || undefined,
      status: f.status,
      sort: SORT[f.sort],
    });
    const c = page.statusCounts;
    return {
      items: page.items.map(toMember),
      page: page.page,
      pageSize: page.pageSize,
      totalItems: page.total,
      totalPages: page.totalPages,
      counts: {
        all: c?.all ?? page.total,
        active: c?.active ?? 0,
        inactive: c?.inactive ?? 0,
        suspended: c?.suspended ?? 0,
      },
    };
  },

  async get(id: string): Promise<MemberDetail> {
    return toMemberDetail(await adminMembersService.getMember(id));
  },

  async create(input: NewMemberInput): Promise<Member> {
    if (!isMockMode)
      return apiRequest<Member>("/members", { method: "POST", body: input });
    await delay(400);
    if (
      memberStore.some(
        (m) => m.email.toLowerCase() === input.email.toLowerCase(),
      )
    )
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
      flags: {
        failedPayment: false,
        incompleteProfile: true,
        flagged: false,
        cancelled: false,
      },
    };
    memberStore.unshift(created);
    return created;
  },

  /** Bulk import from CSV rows; skips rows whose email already exists. */
  async import(
    rows: NewMemberInput[],
  ): Promise<{ added: number; skipped: number }> {
    if (!isMockMode)
      return apiRequest("/members/import", { method: "POST", body: { rows } });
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
    if (!isMockMode)
      return apiRequest<Member>(`/members/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
    await delay(350);
    const { member } = find(id);
    member.status = status;
    return { ...member };
  },

  async changePlan(id: string, plan: PlanId): Promise<Member> {
    if (!isMockMode)
      return apiRequest<Member>(`/members/${id}/plan`, {
        method: "PATCH",
        body: { plan },
      });
    await delay(450);
    const { member } = find(id);
    member.plan = plan;
    return { ...member };
  },

  async sendMessage(id: string, input: MessageInput): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/members/${id}/messages`, {
        method: "POST",
        body: input,
      });
    await delay(500);
    find(id);
  },

  async warn(id: string, reason: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/members/${id}/warnings`, {
        method: "POST",
        body: { reason },
      });
    await delay(350);
    find(id).member.flags.flagged = true;
  },

  async resetPassword(id: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/members/${id}/password-reset`, {
        method: "POST",
      });
    await delay(350);
    find(id);
  },

  async setTwoFactor(id: string, enabled: boolean): Promise<Member> {
    if (!isMockMode)
      return apiRequest<Member>(`/members/${id}/two-factor`, {
        method: "PATCH",
        body: { enabled },
      });
    await delay(350);
    const { member } = find(id);
    member.twoFactor = enabled;
    return { ...member };
  },

  async revokeSession(id: string, sessionId: string): Promise<void> {
    if (!isMockMode)
      return apiRequest<void>(`/members/${id}/sessions/${sessionId}`, {
        method: "DELETE",
      });
    await delay(300);
    find(id);
    revoked.set(id, new Set([...(revoked.get(id) ?? []), sessionId]));
  },
};
