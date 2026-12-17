import { z } from "zod";

/** Paging fields shared by the admin space lists. */
const pageFields = {
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
  hasNext: z.boolean().nullish(),
  hasPrevious: z.boolean().nullish(),
};

/** One row of `GET /admin/spaces/{id}/members` (real response). `userId` is the person; there is no separate membership id. */
export const adminSpaceMemberSchema = z.object({
  userId: z.string(),
  displayName: z.string().nullish(),
  handle: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  tier: z.string().nullish(),
  /** MEMBER or MODERATOR. */
  role: z.string(),
  joinedAt: z.string().nullish(),
  /** When they became a moderator. Null for members. */
  assignedAt: z.string().nullish(),
  /** Null when they have never been seen. */
  lastActiveAt: z.string().nullish(),
  /** "active" = seen in the last 30 days and not suspended or banned; otherwise "inactive". */
  status: z.string().nullish(),
});
export type ApiAdminSpaceMember = z.infer<typeof adminSpaceMemberSchema>;

export const adminSpaceMemberPageSchema = z.object({
  items: z.array(adminSpaceMemberSchema),
  ...pageFields,
  counts: z
    .object({ all: z.number(), active: z.number(), inactive: z.number() })
    .nullish(),
});
export type ApiAdminSpaceMemberPage = z.infer<
  typeof adminSpaceMemberPageSchema
>;

/** One person in `GET /admin/spaces/{id}/candidates` (real response). */
export const adminSpaceCandidateSchema = z.object({
  userId: z.string(),
  displayName: z.string().nullish(),
  handle: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  isMember: z.boolean().nullish(),
});

export const adminSpaceCandidatePageSchema = z.object({
  items: z.array(adminSpaceCandidateSchema),
  ...pageFields,
});
export type ApiAdminSpaceCandidatePage = z.infer<
  typeof adminSpaceCandidatePageSchema
>;

/** Query params for `GET /admin/spaces/{id}/members` (from Swagger). */
export interface ListAdminSpaceMembersParams {
  page?: number;
  pageSize?: number;
  q?: string;
  /** Default "members". */
  role?: "members" | "moderators" | "all";
  /** Default "all". */
  status?: "all" | "active" | "inactive";
}

/** Query params for `GET /admin/spaces/{id}/candidates` (from Swagger). */
export interface ListAdminSpaceCandidatesParams {
  page?: number;
  pageSize?: number;
  q?: string;
  /** "members": people not in the space yet. "moderators": people who are not moderators yet. */
  role?: "members" | "moderators";
}

/** `POST /admin/spaces/{id}/members` request body (from Swagger). The 201 response has no documented shape. */
export interface AddAdminSpaceMembersInput {
  /** 1 to 100 user ids, added as approved members. */
  userIds: string[];
  /** MODERATOR for "Add Moderators". Default MEMBER. Adding as MEMBER never demotes an existing moderator. */
  role?: "MEMBER" | "MODERATOR";
}

/** `PATCH /admin/spaces/{id}/members/{userId}` request body (from Swagger). The 200 response has no documented shape. */
export interface SetAdminSpaceRoleInput {
  /** MODERATOR helps run the space; MEMBER takes that away. */
  role: "MEMBER" | "MODERATOR";
}
