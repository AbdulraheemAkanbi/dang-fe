import {
  adminMemberDetailSchema,
  type ApiAdminMemberDetail,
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
};
