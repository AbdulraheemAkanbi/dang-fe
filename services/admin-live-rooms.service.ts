import {
  adminLiveRoomDetailSchema,
  adminLiveRoomPageSchema,
  type ApiAdminLiveRoomDetail,
  type ApiAdminLiveRoomPage,
  type CancelAdminLiveRoomInput,
  type CreateAdminLiveRoomInput,
  type ListAdminLiveRoomsParams,
  type PublishAdminLiveRoomInput,
  type UpdateAdminLiveRoomInput,
} from "./contracts/admin-live-rooms.contract";
import { ApiError } from "./core/api-error";
import { joinTicketSchema } from "./contracts/inner-circle.contract";
import { http } from "./core/http-client";

const enc = encodeURIComponent;
const base = (spaceId: string) => `/admin/spaces/${enc(spaceId)}/live-rooms`;

/** `/admin/spaces/{spaceId}/live-rooms`: live rooms of a space, for the admin dashboard. */
export const adminLiveRoomsService = {
  /** [Moderator] Live, upcoming, past, drafts and cancelled rooms. */
  list(
    spaceId: string,
    params: ListAdminLiveRoomsParams = {},
  ): Promise<ApiAdminLiveRoomPage> {
    return http.get(base(spaceId), {
      query: { ...params },
      schema: adminLiveRoomPageSchema,
    });
  },

  /** [Moderator] One room: host, speakers, time, attendees, share link. */
  get(spaceId: string, id: string): Promise<ApiAdminLiveRoomDetail> {
    return http.get(`${base(spaceId)}/${enc(id)}`, {
      schema: adminLiveRoomDetailSchema,
    });
  },

  /** [Admin] Schedule a live room (publish now or save as draft). */
  create(
    spaceId: string,
    input: CreateAdminLiveRoomInput,
  ): Promise<ApiAdminLiveRoomDetail> {
    return http.post(base(spaceId), {
      body: input,
      schema: adminLiveRoomDetailSchema,
    });
  },

  /** [Admin] Edit a live room. `speakerIds` replaces the list. */
  update(
    spaceId: string,
    id: string,
    input: UpdateAdminLiveRoomInput,
  ): Promise<void> {
    return http.patch(`${base(spaceId)}/${enc(id)}`, { body: input });
  },

  /** [Admin] Delete a draft (published rooms are cancelled instead). */
  remove(spaceId: string, id: string): Promise<void> {
    return http.delete(`${base(spaceId)}/${enc(id)}`);
  },

  /** [Admin] Publish a draft, optionally notifying the space's members. */
  publish(
    spaceId: string,
    id: string,
    input: PublishAdminLiveRoomInput = {},
  ): Promise<void> {
    return http.post(`${base(spaceId)}/${enc(id)}/publish`, { body: input });
  },

  /** [Admin] End Stream: closes the live room for everyone. */
  end(spaceId: string, id: string): Promise<void> {
    return http.post(`${base(spaceId)}/${enc(id)}/end`);
  },

  /** [Admin] Cancel a live room. Needs a reason. */
  cancel(
    spaceId: string,
    id: string,
    input: CancelAdminLiveRoomInput,
  ): Promise<void> {
    return http.post(`${base(spaceId)}/${enc(id)}/cancel`, { body: input });
  },

  /**
   * [Moderator] Join live as a room owner (host controls: mute, remove, lower hands). Returns the Daily
   * room URL with the owner's token, the same way the events studio does.
   */
  async join(spaceId: string, id: string): Promise<{ url: string }> {
    const t = await http.post(`${base(spaceId)}/${enc(id)}/join`, {
      schema: joinTicketSchema,
    });
    if (!t.url)
      throw new ApiError(404, "This live room has no video room yet.");
    const url = new URL(t.url);
    if (t.token) url.searchParams.set("t", t.token);
    return { url: url.toString() };
  },
};
