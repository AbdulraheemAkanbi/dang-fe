import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { memberStore, PLANS } from "../data/mock";
import { adminMembersService } from "@/services/admin-members.service";
import { uploadsService } from "@/services/uploads.service";
import { paymentsService } from "@/services/payments.service";
import {
  toMember,
  toMemberDetail,
  toMessageInput,
  toOverviewStats,
  toPlan,
} from "./member-mapper";
import type {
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

/** Sessions revoked this session (mock detail is rebuilt on every read). */
const revoked = new Map<string, Set<string>>();

function find(id: string): { member: Member; index: number } {
  const index = memberStore.findIndex((m) => m.id === id);
  const member = memberStore[index];
  if (!member) throw new ApiError(404, "Member not found");
  return { member, index };
}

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
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async overview(_range: {
    from: string;
    to: string;
  }): Promise<MembersOverview> {
    const stats = toOverviewStats(await adminMembersService.getStats());
    // The stats endpoint sends no monthly series, so each of the last 12 months is counted from the member list.
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, i) => {
      const start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1),
      );
      const end = new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1) - 1,
      );
      return {
        start,
        end,
        label: start.toLocaleDateString("en-GB", {
          month: "short",
          timeZone: "UTC",
        }),
      };
    });
    const growth = await Promise.all(
      months.map(async (m) => ({
        label: m.label,
        value: await adminMembersService.countJoined(
          m.start.toISOString(),
          m.end.toISOString(),
        ),
      })),
    );
    return { ...stats, growth, updatedAt: new Date().toISOString() };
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
    const [member, activity, community] = await Promise.all([
      adminMembersService.getMember(id),
      adminMembersService.getMemberActivity(id),
      adminMembersService.getMemberCommunity(id),
    ]);
    return toMemberDetail(member, activity.items, community.spaces.items);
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
    if (status === "active") {
      await adminMembersService.liftSuspension(id);
    } else if (status === "suspended") {
      // The dialog collects no reason or length, so it is filed under "OTHER" and lasts as long as the API
      // allows (364 days); "Reactivate" lifts it sooner.
      await adminMembersService.suspend(id, {
        reason: "OTHER",
        duration: "CUSTOM",
        endsAt: new Date(Date.now() + 364 * 86_400_000).toISOString(),
      });
    } else {
      throw new ApiError(
        400,
        "The API has no way to set a member to inactive.",
      );
    }
    return toMember({ id, status });
  },

  async changePlan(id: string, plan: PlanId): Promise<Member> {
    // The API takes a plan id, not a tier name: find the live plan for that tier.
    if (plan === "free")
      throw new ApiError(400, "The API can’t move a member to the Free plan.");
    const [plans, current] = await Promise.all([
      paymentsService.listActivePlans(),
      adminMembersService.getMember(id),
    ]);
    const target = plans.find((p) => p.tier === plan);
    if (!target)
      throw new ApiError(
        400,
        `${PLANS[plan].name} isn’t published with a price yet.`,
      );
    // A member on a plan keeps their current cycle; a FREE member must name the cycle of the checkout link.
    const isFree = toPlan(current.profile?.membershipTier) === "free";
    const billingCycle = isFree
      ? target.monthlyPrice !== undefined
        ? "MONTHLY"
        : "ANNUAL"
      : undefined;
    await adminMembersService.changePlan(id, {
      planId: target.id,
      ...(billingCycle ? { billingCycle } : {}),
    });
    return toMember({ id, tier: plan.toUpperCase() });
  },

  async sendMessage(id: string, input: MessageInput): Promise<void> {
    // The file goes up first; the message then carries its upload id.
    const attachmentUploadId = input.attachment
      ? await uploadsService.upload(
          input.attachment,
          "MEMBER_MESSAGE_ATTACHMENT",
        )
      : undefined;
    await adminMembersService.sendMessage(id, {
      ...toMessageInput(input),
      ...(attachmentUploadId ? { attachmentUploadId } : {}),
    });
  },

  async warn(id: string, reason: string): Promise<void> {
    // The dialog has no reason picker, so the warning is filed under the API's catch-all code "OTHER".
    // Its text is what the member reads.
    await adminMembersService.warn(id, {
      reason: "OTHER",
      memberMessage: reason,
    });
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
