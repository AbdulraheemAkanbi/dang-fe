import {
  adminMemberActivityPageSchema,
  adminMemberCommunitySchema,
  adminMemberDetailSchema,
  adminMemberPageSchema,
  adminMemberStatsSchema,
  type ApiAdminMemberActivityPage,
  type ApiAdminMemberCommunity,
  type ApiAdminMemberDetail,
  type ApiAdminMemberPage,
  type ApiAdminMemberStats,
  type ListAdminMemberActivityParams,
  type ListAdminMembersParams,
  type SendMemberMessageInput,
  type ChangeMemberPlanInput,
  type WarnMemberInput,
  type SuspendMemberInput,
} from "./contracts/admin-members.contract";
import { http } from "./core/http-client";

/** `/admin/members`: member management for the admin dashboard. Grows one endpoint at a time. */
export const adminMembersService = {
  /** [Admin] A member in full: profile, account, membership, counts and moderation summary. */
  getMember(id: string): Promise<ApiAdminMemberDetail> {
    return http.get(`/admin/members/${encodeURIComponent(id)}`, {
      schema: adminMemberDetailSchema,
    });
  },

  /** [Admin] List members with status tabs, filters and counts. Page numbers, not a cursor. */
  listMembers(
    params: ListAdminMembersParams = {},
  ): Promise<ApiAdminMemberPage> {
    return http.get("/admin/members", {
      query: { ...params },
      schema: adminMemberPageSchema,
    });
  },

  /** [Admin] Member totals, tier split and "needs attention" counts. Takes no parameters. */
  getStats(): Promise<ApiAdminMemberStats> {
    return http.get("/admin/members/stats", {
      schema: adminMemberStatsSchema,
    });
  },

  /** [Admin] A member's activity timeline, newest first. Page with `before` = the previous page's `nextBefore`. */
  getMemberActivity(
    id: string,
    params: ListAdminMemberActivityParams = {},
  ): Promise<ApiAdminMemberActivityPage> {
    return http.get(`/admin/members/${encodeURIComponent(id)}/activity`, {
      query: { ...params },
      schema: adminMemberActivityPageSchema,
    });
  },

  /** [Admin] Spaces a member is in (up to 50, newest first) and events they RSVP'd to or attended. Takes no parameters. */
  getMemberCommunity(id: string): Promise<ApiAdminMemberCommunity> {
    return http.get(`/admin/members/${encodeURIComponent(id)}/community`, {
      schema: adminMemberCommunitySchema,
    });
  },

  /** [Admin] Send a member a direct message (in-app, email or both). The 201 response has no documented shape, so nothing is read from it. */
  sendMessage(id: string, input: SendMemberMessageInput): Promise<void> {
    return http.post(`/admin/members/${encodeURIComponent(id)}/message`, {
      body: input,
    });
  },

  /**
   * [Admin] Change a member's membership. A member with a plan is switched; a FREE member gets an
   * in-app notice and an email with a pay link instead. The 200 response has no documented shape.
   */
  changePlan(id: string, input: ChangeMemberPlanInput): Promise<void> {
    return http.post(`/admin/members/${encodeURIComponent(id)}/change-plan`, {
      body: input,
    });
  },

  /**
   * [Moderator] Warn a member. A warning is a strike; the third in 30 days suspends them for 7 days
   * automatically. The 200 response has no documented shape, so nothing is read from it.
   */
  warn(id: string, input: WarnMemberInput): Promise<void> {
    return http.post(`/admin/members/${encodeURIComponent(id)}/warn`, {
      body: input,
    });
  },

  /** [Moderator] Suspend a member: they can read but not post, reply or message. The 200 response has no documented shape. */
  suspend(id: string, input: SuspendMemberInput): Promise<void> {
    return http.post(`/admin/members/${encodeURIComponent(id)}/suspend`, {
      body: input,
    });
  },

  /** [Moderator] Lift a running suspension now. Takes no body. */
  liftSuspension(id: string): Promise<void> {
    return http.post(
      `/admin/members/${encodeURIComponent(id)}/lift-suspension`,
    );
  },

  /** How many members joined in a date range. Uses the list with a page size of 1, just to read the total. */
  async countJoined(from: string, to: string): Promise<number> {
    const page = await http.get("/admin/members", {
      query: { page: 1, pageSize: 1, joinedFrom: from, joinedTo: to },
      schema: adminMemberPageSchema,
    });
    return page.total;
  },
};
