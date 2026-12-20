import { apiRequest, isMockMode } from "@/lib/api-client";
import { z } from "zod";
import { adminLiveRoomsService } from "@/services/admin-live-rooms.service";
import { joinTicketSchema } from "@/services/contracts/inner-circle.contract";
import { rows, str } from "@/services/contracts/moderation.contract";
import { http } from "@/services/core/http-client";
import { adminSpacesService } from "@/services/admin-spaces.service";
import type {
  ApiAdminLiveRoom,
  ApiAdminLiveRoomDetail,
} from "@/services/contracts/admin-live-rooms.contract";
import {
  getRoomMock,
  roomsStartingBeforeMock,
  toggleRoomLikeMock,
} from "../data/mock";
import type {
  LiveRoom,
  LiveRoomDetail,
  LiveRoomInput,
  LiveTab,
  Person,
} from "../type";

const delay = (ms = 250): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));

const EPOCH = new Date(0).toISOString();
const enc = encodeURIComponent;

const toPerson = (p: {
  userId: string;
  displayName?: string | null;
  handle?: string | null;
  avatarUrl?: string | null;
}): Person => ({
  id: p.userId,
  name: p.displayName ?? "Unnamed member",
  username: p.handle ?? "",
  avatarUrl: p.avatarUrl ?? undefined,
});

/** A live room from the admin endpoints as the UI's LiveRoom. The API has no like or reply counts, so those are 0. */
function toLiveRoom(
  r: ApiAdminLiveRoom | ApiAdminLiveRoomDetail,
  spaceId: string,
): LiveRoom {
  const detail = r as ApiAdminLiveRoomDetail;
  return {
    id: r.id,
    spaceId: detail.spaceId ?? spaceId,
    spaceName: detail.spaceName ?? "",
    spaceCategory: "",
    title: r.title,
    hostName: r.host?.displayName ?? "Host",
    hostAvatarUrl: r.host?.avatarUrl ?? undefined,
    status: r.isLive ? "live" : r.state === "ended" ? "ended" : "upcoming",
    startsAt: r.startsAt ?? EPOCH,
    createdAt: detail.createdAt ?? r.publishedAt ?? r.startsAt ?? EPOCH,
    listenerCount: r.listening ?? 0,
    interestedCount: r.interestedCount ?? 0,
    replyCount: 0,
    likeCount: 0,
    speakers: (r.speakers ?? []).map(toPerson),
  };
}

const DEFAULT_LENGTH_MS = 60 * 60_000;

export const liveService = {
  async listRooms(spaceId: string, tab: LiveTab): Promise<LiveRoom[]> {
    // The screen's two tabs are Live and Upcoming; drafts, past and cancelled rooms are not shown.
    const page = await adminLiveRoomsService.list(spaceId, {
      tab,
      pageSize: 50,
    });
    return page.items.map((r) => toLiveRoom(r, spaceId));
  },

  /** Live and upcoming rooms in every space that start before `before` (ISO). Still mock: the API has no cross-space list. */
  async roomsStartingBefore(before: string): Promise<LiveRoom[]> {
    if (isMockMode) {
      await delay(150);
      return roomsStartingBeforeMock(before);
    }
    return apiRequest<LiveRoom[]>(
      `/events?status=upcoming,live&starts_before=${encodeURIComponent(before)}`,
    );
  },

  /** No like endpoint exists for live rooms. */
  async toggleRoomLike(roomId: string): Promise<void> {
    if (isMockMode) {
      await delay(150);
      return toggleRoomLikeMock(roomId);
    }
    return apiRequest<void>(`/events/${roomId}/like`, { method: "POST" });
  },

  /**
   * The room header's details. With the space known it comes from the admin endpoint; people and
   * chat come from the Daily call (`useRoomSession`), so they start empty. Without a space the old
   * mock room is used.
   */
  async getRoom(roomId: string, spaceId?: string): Promise<LiveRoomDetail> {
    if (spaceId) {
      const r = await adminLiveRoomsService.get(spaceId, roomId);
      return { ...toLiveRoom(r, spaceId), participants: [], messages: [] };
    }
    if (isMockMode) {
      await delay(150);
      const room = getRoomMock(roomId);
      if (!room) throw new Error("Live room not found");
      return room;
    }
    return apiRequest<LiveRoomDetail>(`/events/${roomId}`);
  },

  async createRoom(input: LiveRoomInput): Promise<LiveRoom> {
    // "Start now" has no flag in the API: the room starts one minute from now (it has to be in the future).
    const start = input.scheduledAt
      ? new Date(input.scheduledAt)
      : new Date(Date.now() + 60_000);
    const created = await adminLiveRoomsService.create(input.spaceId, {
      title: input.title,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + DEFAULT_LENGTH_MS).toISOString(),
      timezone: "Africa/Lagos",
      speakerIds: input.speakerIds.length > 0 ? input.speakerIds : undefined,
      recordSession: false,
      // The drawer's buttons say "Go Live Now" and "Schedule Live", so the room is published, not saved as a draft.
      publish: true,
      notifyMembers: false,
    });
    return toLiveRoom(created, input.spaceId);
  },

  /**
   * Joins as a room owner (mute, remove, end): `{ roomUrl, token }` for the Daily call.
   * Open from 15 minutes before the start until the room ends.
   */
  async joinRoom(spaceId: string, roomId: string): Promise<{ url: string; token?: string }> {
    const t = await http.post(`/admin/spaces/${enc(spaceId)}/live-rooms/${enc(roomId)}/join`, { schema: joinTicketSchema });
    if (!t.url) throw new Error("This live room has no call link yet.");
    return { url: t.url, token: t.token };
  },

  /** User ids of members with a raised hand, first raised first (members raise hands through the API). */
  async raisedHands(spaceId: string, roomId: string): Promise<string[]> {
    const res = await http.get(`/spaces/${enc(spaceId)}/live-rooms/${enc(roomId)}/hands`, { schema: z.unknown() });
    return rows(res)
      .map((h) => str(h, "userId", "user.id", "member.id", "id"))
      .filter((id): id is string => Boolean(id));
  },

  /** Ends a live room, or cancels an upcoming one (the dialog's "Cancel session"). */
  async endRoom(roomId: string, spaceId: string, live: boolean): Promise<void> {
    if (live) {
      await adminLiveRoomsService.end(spaceId, roomId);
      return;
    }
    await adminLiveRoomsService.cancel(spaceId, roomId, {
      reason: "Cancelled by an admin",
      notifyMembers: true,
    });
  },

  /** People who can be picked as speakers: the DANG members list. */
  async listSpeakerCandidates(spaceId: string): Promise<Person[]> {
    const page = await adminSpacesService.getMembers(spaceId, {
      role: "all",
      pageSize: 50,
    });
    return page.items
      .map(toPerson)
      .map((p, i) => ({ ...p, id: page.items[i]!.userId }));
  },
};
