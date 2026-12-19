import { z } from "zod";

const person = z.object({
  userId: z.string(),
  displayName: z.string().nullish(),
  handle: z.string().nullish(),
  avatarUrl: z.string().nullish(),
});

/** A live room in `GET /admin/spaces/{spaceId}/live-rooms` (real response). */
export const adminLiveRoomSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullish(),
  imageUrl: z.string().nullish(),
  /** ISO. */
  startsAt: z.string().nullish(),
  endsAt: z.string().nullish(),
  timezone: z.string().nullish(),
  /** Seen: "draft". The tabs are live, upcoming, past, drafts and cancelled. */
  state: z.string().nullish(),
  isLive: z.boolean().nullish(),
  recordSession: z.boolean().nullish(),
  hasRoom: z.boolean().nullish(),
  publishedAt: z.string().nullish(),
  endedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  /** A path in the member app, e.g. "/spaces/{id}/live/{roomId}". */
  shareLink: z.string().nullish(),
  host: person.nullish(),
  /** Empty in the only response seen, so the item shape is assumed to match `host`. */
  speakers: z.array(person).nullish(),
  interestedCount: z.number().nullish(),
  attendeeCount: z.number().nullish(),
  /** People in the room right now. Null when it isn't live. */
  listening: z.number().nullish(),
});
export type ApiAdminLiveRoom = z.infer<typeof adminLiveRoomSchema>;

export const adminLiveRoomPageSchema = z.object({
  items: z.array(adminLiveRoomSchema),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
  hasNext: z.boolean().nullish(),
  hasPrevious: z.boolean().nullish(),
  tabCounts: z
    .object({
      live: z.number(),
      upcoming: z.number(),
      past: z.number(),
      drafts: z.number(),
      cancelled: z.number(),
      all: z.number(),
    })
    .nullish(),
});
export type ApiAdminLiveRoomPage = z.infer<typeof adminLiveRoomPageSchema>;

/** `GET /admin/spaces/{spaceId}/live-rooms/{id}` (and the 201 of the create call): the room plus its space, attendees and reason. */
export const adminLiveRoomDetailSchema = adminLiveRoomSchema.extend({
  spaceId: z.string().nullish(),
  spaceName: z.string().nullish(),
  createdAt: z.string().nullish(),
  hasRecording: z.boolean().nullish(),
  cancellationReason: z.string().nullish(),
  attendees: z
    .object({ total: z.number(), items: z.array(z.unknown()) })
    .nullish(),
  /** How many members were told, on the create response. */
  notified: z.number().nullish(),
});
export type ApiAdminLiveRoomDetail = z.infer<typeof adminLiveRoomDetailSchema>;

export type LiveRoomTabParam =
  | "live"
  | "upcoming"
  | "past"
  | "drafts"
  | "cancelled"
  | "all";

/** Query params for `GET /admin/spaces/{spaceId}/live-rooms` (from Swagger). */
export interface ListAdminLiveRoomsParams {
  page?: number;
  pageSize?: number;
  q?: string;
  /** Default "all". */
  tab?: LiveRoomTabParam;
}

/** `POST /admin/spaces/{spaceId}/live-rooms` request body (from Swagger and a real 201). */
export interface CreateAdminLiveRoomInput {
  title: string;
  description?: string;
  /** The host: an approved member of the space or staff. Defaults to the signed-in admin. */
  hostId?: string;
  /** Members of the space (or staff), in order. Up to 10. */
  speakerIds?: string[];
  /** UTC ISO instant. Must be in the future. */
  startsAt: string;
  /** UTC ISO instant, at most 12 hours after the start. */
  endsAt: string;
  /** IANA zone the times were picked in. Default Africa/Lagos. */
  timezone?: string;
  recordSession?: boolean;
  /** An uploaded EVENT_COVER image. */
  coverUploadId?: string;
  /** false saves a draft. */
  publish?: boolean;
  /** Tell the space's members when publishing. */
  notifyMembers?: boolean;
}

/** `PATCH .../live-rooms/{id}` request body (from Swagger). Not once ended or cancelled. A live room can change its end but not its start. */
export type UpdateAdminLiveRoomInput = Partial<
  Omit<CreateAdminLiveRoomInput, "publish" | "notifyMembers">
>;

/** `POST .../live-rooms/{id}/publish` request body. */
export interface PublishAdminLiveRoomInput {
  /** Notify every member of the space. Default false. */
  notifyMembers?: boolean;
}

/** `POST .../live-rooms/{id}/cancel` request body. */
export interface CancelAdminLiveRoomInput {
  /** 3 to 500 characters. */
  reason: string;
  /** Tell the space's members. People who asked to be reminded are always told. Default true. */
  notifyMembers?: boolean;
}
