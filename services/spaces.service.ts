import {
  spaceListSchema,
  spaceMemberListSchema,
  spaceMemberSchema,
  spaceMemberPageSchema,
  spaceSchema,
  spaceRulesSchema,
  type ApiSpaceRules,
  type ApiSpace,
  type ApiSpaceMember,
  type ApiSpaceMemberPage,
  type CreateSpaceInput,
  type UpdateSpaceInput,
  type InviteMemberInput,
  type AssignRoleInput,
} from "./contracts/spaces.contract";
import { http } from "./core/http-client";

/** Stop after this many pages (100 rows each) so a runaway list can't hang the screen. */
const MAX_PAGES = 20;

/** `/spaces`: community spaces. */
export const spacesService = {
  /** [Admin] Create a space. */
  createSpace(input: CreateSpaceInput): Promise<ApiSpace> {
    return http.post("/spaces", { body: input, schema: spaceSchema });
  },

  /**
   * [Member] Every space the admin can see (`tab=all`: joined or not), read page by page.
   * Callers filter and page the result themselves.
   */
  async getSpaces(category?: string): Promise<ApiSpace[]> {
    const all: ApiSpace[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await http.get("/spaces", { query: { tab: "all", category, page, pageSize: 100 }, schema: spaceListSchema });
      all.push(...res.items);
      if (!res.hasNext || res.items.length === 0) break;
    }
    return all;
  },

  /** [Member] Get one space's details. */
  getSpace(id: string): Promise<ApiSpace> {
    return http.get(`/spaces/${encodeURIComponent(id)}`, {
      schema: spaceSchema,
    });
  },

  /** [Admin] Update a space. */
  updateSpace(id: string, input: UpdateSpaceInput): Promise<ApiSpace> {
    return http.patch(`/spaces/${encodeURIComponent(id)}`, {
      body: input,
      schema: spaceSchema,
    });
  },

  /** [Member] Join an open channel. Returns the new membership. Circles need apply instead. */
  joinSpace(id: string): Promise<ApiSpaceMember> {
    return http.post(`/spaces/${encodeURIComponent(id)}/join`, {
      schema: spaceMemberSchema,
    });
  },

  /** [Member] Leave a space. Removes the signed-in user from it. */
  leaveSpace(id: string): Promise<void> {
    return http.delete(`/spaces/${encodeURIComponent(id)}/members/me`);
  },

  /** [Member] List members, newest first, cursor paged. Returns { items, nextCursor }. */
  getSpaceMembers(
    id: string,
    params: {
      cursor?: string;
      limit?: number;
      role?: "MEMBER" | "MODERATOR";
      q?: string;
    } = {},
  ): Promise<ApiSpaceMemberPage> {
    return http.get(`/spaces/${encodeURIComponent(id)}/members`, {
      query: params,
      schema: spaceMemberPageSchema,
    });
  },

  /** [Member/Admin] Invite someone into a space. They are approved straight away. */
  inviteMember(id: string, input: InviteMemberInput): Promise<ApiSpaceMember> {
    return http.post(`/spaces/${encodeURIComponent(id)}/invite`, {
      body: input,
      schema: spaceMemberSchema,
    });
  },

  /** [Member] Apply to join a private circle. Creates a PENDING membership. */
  applyToSpace(id: string): Promise<ApiSpaceMember> {
    return http.post(`/spaces/${encodeURIComponent(id)}/apply`, {
      schema: spaceMemberSchema,
    });
  },

  /** [Member/Admin] Every pending application for a space (oldest first), page by page. */
  async getSpaceApplications(id: string): Promise<ApiSpaceMember[]> {
    const all: ApiSpaceMember[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await http.get(`/spaces/${encodeURIComponent(id)}/applications`, { query: { page, pageSize: 100 }, schema: spaceMemberListSchema });
      all.push(...res.items);
      if (!res.hasNext || res.items.length === 0) break;
    }
    return all;
  },

  /** [Member/Admin] Approve an application. memberId is the application's `id`. */
  approveApplication(id: string, memberId: string): Promise<ApiSpaceMember> {
    return http.patch(
      `/spaces/${encodeURIComponent(id)}/applications/${encodeURIComponent(memberId)}/approve`,
      { schema: spaceMemberSchema },
    );
  },

  /** [Member/Admin] Reject an application. Not tested yet. */
  rejectApplication(id: string, memberId: string): Promise<ApiSpaceMember> {
    return http.patch(
      `/spaces/${encodeURIComponent(id)}/applications/${encodeURIComponent(memberId)}/reject`,
      { schema: spaceMemberSchema },
    );
  },

  /** [Member/Admin] Assign a role to a member. memberId is the membership's `id`. */
  assignRole(
    id: string,
    memberId: string,
    input: AssignRoleInput,
  ): Promise<ApiSpaceMember> {
    return http.patch(
      `/spaces/${encodeURIComponent(id)}/members/${encodeURIComponent(memberId)}/role`,
      { body: input, schema: spaceMemberSchema },
    );
  },

  /** [Member] Circle rules: guidelines, published rules, posting rules and the strike ladder. Channels get empty lists and null posting/strikes. */
  getSpaceRules(id: string): Promise<ApiSpaceRules> {
    return http.get(`/spaces/${encodeURIComponent(id)}/rules`, {
      schema: spaceRulesSchema,
    });
  },
};
