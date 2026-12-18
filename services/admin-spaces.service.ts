import {
  adminSpaceCandidatePageSchema,
  adminSpaceDetailSchema,
  adminSpaceMemberPageSchema,
  adminSpacePageSchema,
  adminSpaceStatsSchema,
  type AddAdminSpaceMembersInput,
  type ApiAdminSpaceCandidatePage,
  type ApiAdminSpaceDetail,
  type ApiAdminSpaceMemberPage,
  type ApiAdminSpacePage,
  type ApiAdminSpaceStats,
  type ListAdminSpaceCandidatesParams,
  type ListAdminSpaceMembersParams,
  type ListAdminSpacesParams,
  type SetAdminSpaceRoleInput,
  type DeleteAdminSpaceInput,
  type PostAsDangInput,
  type SetAdminSpaceCoverInput,
} from "./contracts/admin-spaces.contract";
import { http } from "./core/http-client";

const enc = encodeURIComponent;

/** `/admin/spaces`: space management for the admin dashboard. Grows one endpoint at a time. */
export const adminSpacesService = {
  /** [Admin] The Members tab: members or moderators, search, active/inactive filter and counts. */
  getMembers(
    id: string,
    params: ListAdminSpaceMembersParams = {},
  ): Promise<ApiAdminSpaceMemberPage> {
    return http.get(`/admin/spaces/${enc(id)}/members`, {
      query: { ...params },
      schema: adminSpaceMemberPageSchema,
    });
  },

  /** [Admin] The "Add Members" / "Add Moderators" picker: DANG members who can be added. */
  getCandidates(
    id: string,
    params: ListAdminSpaceCandidatesParams = {},
  ): Promise<ApiAdminSpaceCandidatePage> {
    return http.get(`/admin/spaces/${enc(id)}/candidates`, {
      query: { ...params },
      schema: adminSpaceCandidatePageSchema,
    });
  },

  /** [Admin] Remove a member from the space. The path takes the user's id. */
  removeMember(id: string, userId: string): Promise<void> {
    return http.delete(`/admin/spaces/${enc(id)}/members/${enc(userId)}`);
  },

  /** [Admin] Add up to 100 people (approved): as members, or as moderators (role MODERATOR). */
  addMembers(id: string, input: AddAdminSpaceMembersInput): Promise<void> {
    return http.post(`/admin/spaces/${enc(id)}/members`, { body: input });
  },

  /** [Admin] Make a member a moderator of the space, or a member again. The path takes the user's id. */
  setRole(
    id: string,
    userId: string,
    input: SetAdminSpaceRoleInput,
  ): Promise<void> {
    return http.patch(`/admin/spaces/${enc(id)}/members/${enc(userId)}`, {
      body: input,
    });
  },

  /** [Moderator] Spaces with members, posts, moderators and last activity. */
  listSpaces(params: ListAdminSpacesParams = {}): Promise<ApiAdminSpacePage> {
    return http.get("/admin/spaces", {
      query: { ...params },
      schema: adminSpacePageSchema,
    });
  },

  /** [Admin] Totals, 6-month posts/replies trend and most active spaces. No parameters. */
  getStats(): Promise<ApiAdminSpaceStats> {
    return http.get("/admin/spaces/stats", { schema: adminSpaceStatsSchema });
  },

  /** [Admin] A space with its counts, today vs yesterday, pending posts and pin. */
  getSpace(id: string): Promise<ApiAdminSpaceDetail> {
    return http.get(`/admin/spaces/${enc(id)}`, {
      schema: adminSpaceDetailSchema,
    });
  },

  /** [Admin] Archive: hidden from members, no new posts, nothing deleted. Takes no body. */
  archive(id: string): Promise<void> {
    return http.post(`/admin/spaces/${enc(id)}/archive`);
  },

  /** [Admin] Restore an archived space. Takes no body. */
  restore(id: string): Promise<void> {
    return http.post(`/admin/spaces/${enc(id)}/restore`);
  },

  /** [Admin] Delete permanently (the name must be typed). Posts, replies and memberships go with it. */
  deleteSpace(id: string, input: DeleteAdminSpaceInput): Promise<void> {
    return http.post(`/admin/spaces/${enc(id)}/delete`, { body: input });
  },

  /** [Admin] Post as DANG in a space (live straight away; members see DANG, not the admin). */
  postAsDang(id: string, input: PostAsDangInput): Promise<void> {
    return http.post(`/admin/spaces/${enc(id)}/posts`, { body: input });
  },
  /** [Admin] Set the cover image from a confirmed SPACE_COVER upload. */
  setCover(id: string, input: SetAdminSpaceCoverInput): Promise<void> {
    return http.post(`/admin/spaces/${enc(id)}/cover`, { body: input });
  },
};
