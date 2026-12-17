import {
  adminSpaceCandidatePageSchema,
  adminSpaceMemberPageSchema,
  type ApiAdminSpaceCandidatePage,
  type ApiAdminSpaceMemberPage,
  type ListAdminSpaceCandidatesParams,
  type ListAdminSpaceMembersParams,
  type AddAdminSpaceMembersInput,
  type SetAdminSpaceRoleInput,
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
};
