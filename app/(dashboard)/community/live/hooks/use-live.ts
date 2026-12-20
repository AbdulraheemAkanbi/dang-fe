"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { liveService } from "../api/live.service";
import type { LiveRoom, LiveRoomInput, LiveTab } from "../type";

export const liveKeys = {
  all: ["community", "live"] as const,
  rooms: (spaceId: string, tab: LiveTab) =>
    [...liveKeys.all, "rooms", spaceId, tab] as const,
  room: (roomId: string, spaceId?: string) => [...liveKeys.all, "room", roomId, spaceId ?? ""] as const,
  candidates: (spaceId: string) =>
    [...liveKeys.all, "speakers", spaceId] as const,
};

export const useLiveRooms = (spaceId: string, tab: LiveTab) =>
  useQuery({
    queryKey: liveKeys.rooms(spaceId, tab),
    queryFn: () => liveService.listRooms(spaceId, tab),
  });

export const useLiveRoom = (roomId: string, spaceId?: string) =>
  useQuery({
    queryKey: [...liveKeys.room(roomId), spaceId ?? ""],
    queryFn: () => liveService.getRoom(roomId, spaceId),
    staleTime: Infinity,
    // While the room hasn't started, check every few seconds so the page joins as soon as it's live.
    refetchInterval: (q) => (spaceId && q.state.data?.status === "upcoming" ? 5_000 : false),
    refetchOnWindowFocus: false,
  });

export const useSpeakerCandidates = (spaceId: string, enabled: boolean) =>
  useQuery({
    queryKey: liveKeys.candidates(spaceId),
    queryFn: () => liveService.listSpeakerCandidates(spaceId),
    enabled,
  });

export function useCreateLiveRoom() {
  const qc = useQueryClient();
  return useMutation<LiveRoom, Error, LiveRoomInput>({
    mutationFn: (input) => liveService.createRoom(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

export function useToggleRoomLike() {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (roomId) => liveService.toggleRoomLike(roomId),
    onSuccess: () => qc.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

export function useEndLiveRoom() {
  const qc = useQueryClient();
  return useMutation<void, Error, LiveRoom>({
    mutationFn: (room) =>
      liveService.endRoom(room.id, room.spaceId, room.status === "live"),
    onSuccess: () => qc.invalidateQueries({ queryKey: liveKeys.all }),
  });
}

export function useJoinLiveRoom() {
  return useMutation<
    { url: string },
    Error,
    { spaceId: string; roomId: string }
  >({
    mutationFn: ({ spaceId, roomId }) => liveService.joinRoom(spaceId, roomId),
  });
}

/** Ends a room for everyone (never cancels, unlike `useEndLiveRoom`, which cancels rooms that haven't started). */
export function useStopLiveRoom() {
  const qc = useQueryClient();
  return useMutation<void, Error, { spaceId: string; roomId: string }>({
    mutationFn: ({ spaceId, roomId }) =>
      liveService.endRoom(roomId, spaceId, true),
    onSuccess: () => qc.invalidateQueries({ queryKey: liveKeys.all }),
  });
}
