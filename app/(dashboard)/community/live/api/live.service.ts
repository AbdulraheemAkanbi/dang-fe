import { apiRequest, isMockMode } from "@/lib/api-client";
import {
  createRoomMock,
  endRoomMock,
  getRoomMock,
  listRoomsMock,
  roomsStartingBeforeMock,
  toggleRoomLikeMock,
  SPEAKER_CANDIDATES,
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

/**
 * Real-mode endpoints are assumed. The spec only defines `POST /events`
 * ({title, description, scheduled_at, duration_mins, tier_required, max_participants})
 * plus `POST /events/:id/join-token` (Daily.co). `space_id` / `speaker_ids` / `status`
 * filters below are extra fields to agree with the backend team.
 */
export const liveService = {
  async listRooms(spaceId: string, tab: LiveTab): Promise<LiveRoom[]> {
    if (isMockMode) {
      await delay();
      return listRoomsMock(spaceId, tab);
    }
    return apiRequest<LiveRoom[]>(`/events?space_id=${spaceId}&status=${tab}`);
  },

  /** Live and upcoming rooms in every space that start before `before` (ISO). */
  async roomsStartingBefore(before: string): Promise<LiveRoom[]> {
    if (isMockMode) {
      await delay(150);
      return roomsStartingBeforeMock(before);
    }
    return apiRequest<LiveRoom[]>(`/events?status=upcoming,live&starts_before=${encodeURIComponent(before)}`);
  },

  async toggleRoomLike(roomId: string): Promise<void> {
    if (isMockMode) {
      await delay(150);
      return toggleRoomLikeMock(roomId);
    }
    return apiRequest<void>(`/events/${roomId}/like`, { method: "POST" });
  },

  async getRoom(roomId: string): Promise<LiveRoomDetail> {
    if (isMockMode) {
      await delay(150);
      const room = getRoomMock(roomId);
      if (!room) throw new Error("Live room not found");
      return room;
    }
    // Room metadata from the API; participants + chat come from Daily.co / Stream.io at runtime.
    return apiRequest<LiveRoomDetail>(`/events/${roomId}`);
  },

  async createRoom(input: LiveRoomInput): Promise<LiveRoom> {
    if (isMockMode) {
      await delay(400);
      return createRoomMock(input);
    }
    return apiRequest<LiveRoom>("/events", {
      method: "POST",
      body: {
        title: input.title,
        scheduled_at: input.scheduledAt ?? new Date().toISOString(),
        space_id: input.spaceId,
        speaker_ids: input.speakerIds,
        start_now: input.scheduledAt === null,
      },
    });
  },

  async endRoom(roomId: string): Promise<void> {
    if (isMockMode) {
      await delay(250);
      endRoomMock(roomId);
      return;
    }
    await apiRequest<void>(`/events/${roomId}/end`, { method: "POST" });
  },

  async listSpeakerCandidates(spaceId: string): Promise<Person[]> {
    if (isMockMode) {
      await delay(150);
      return SPEAKER_CANDIDATES;
    }
    return apiRequest<Person[]>(`/spaces/${spaceId}/members`);
  },
};
