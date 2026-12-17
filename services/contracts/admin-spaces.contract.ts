import { z } from "zod";
import { spaceSchema } from "./spaces.contract";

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

/** A space as `GET /admin/spaces` returns it: the plain space plus its counts. */
export const adminSpaceSchema = spaceSchema.extend({
  /** e.g. "SP-0024". */
  code: z.string().nullish(),
  members: z.number().nullish(),
  posts: z.number().nullish(),
  moderators: z.number().nullish(),
  /** Null when nothing has happened in the space. */
  lastActivityAt: z.string().nullish(),
});
export type ApiAdminSpace = z.infer<typeof adminSpaceSchema>;

export const adminSpacePageSchema = z.object({
  items: z.array(adminSpaceSchema),
  ...pageFields,
  statusCounts: z
    .object({ active: z.number(), archived: z.number(), all: z.number() })
    .nullish(),
});
export type ApiAdminSpacePage = z.infer<typeof adminSpacePageSchema>;

/** `GET /admin/spaces/{id}`: the same fields plus who created it, pending posts and today vs yesterday. */
export const adminSpaceDetailSchema = adminSpaceSchema.extend({
  createdBy: z
    .object({
      id: z.string(),
      profile: z
        .object({
          displayName: z.string().nullish(),
          avatarUrl: z.string().nullish(),
        })
        .nullish(),
    })
    .nullish(),
  pendingPosts: z.number().nullish(),
  /** Null in the only response seen, so its shape is unknown. */
  pinnedPost: z.unknown().nullish(),
  activity: z
    .object({
      postsToday: z.number().nullish(),
      postsYesterday: z.number().nullish(),
      repliesToday: z.number().nullish(),
      repliesYesterday: z.number().nullish(),
    })
    .nullish(),
});
export type ApiAdminSpaceDetail = z.infer<typeof adminSpaceDetailSchema>;

const statCardSchema = z.object({
  value: z.number(),
  previous: z.number().nullish(),
  change: z.number().nullish(),
  /** Null when there was nothing to compare with. */
  changePercent: z.number().nullish(),
});

/** `GET /admin/spaces/stats` (real response). */
export const adminSpaceStatsSchema = z.object({
  cards: z.object({
    totalSpaces: statCardSchema,
    activeSpaces: statCardSchema,
    totalMembers: statCardSchema,
    totalPosts: statCardSchema,
  }),
  /** Six or more months, oldest first. `month` is the first day of the month (ISO). */
  trend: z.array(
    z.object({ month: z.string(), posts: z.number(), replies: z.number() }),
  ),
  mostActive: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      members: z.number().nullish(),
      postsLast30Days: z.number().nullish(),
      lastActivityAt: z.string().nullish(),
    }),
  ),
});
export type ApiAdminSpaceStats = z.infer<typeof adminSpaceStatsSchema>;

/** Query params for `GET /admin/spaces` (from Swagger). */
export interface ListAdminSpacesParams {
  page?: number;
  pageSize?: number;
  q?: string;
  /** Default "active". */
  status?: "active" | "archived" | "all";
  /** The category name, e.g. "Finance". */
  category?: string;
}

/** `POST /admin/spaces/{id}/delete` request body (from Swagger). The 200 response has no documented shape. */
export interface DeleteAdminSpaceInput {
  /** The space's exact name, as typed to confirm. */
  confirmName: string;
}

/** `POST /admin/spaces/{id}/posts` request body (from Swagger). Posts as DANG, live straight away; members see DANG, not the admin. The 201 response has no documented shape. */
export interface PostAsDangInput {
  /** 1 to 2000 characters. */
  body: string;
}

/** `POST /admin/spaces/{id}/cover` request body (from Swagger). The 200 response has no documented shape. */
export interface SetAdminSpaceCoverInput {
  /** A confirmed SPACE_COVER upload id. */
  uploadId: string;
}
