"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { liveService } from "../api/live.service";
import type { LiveRoom, LiveRoomInput, LiveTab } from "../type";

export const liveKeys = {
  all: ["community", "live"] as const,
  rooms: (spaceId: string, tab: LiveTab) =>
    [...liveKeys.all, "rooms", spaceId, tab] as const,
  room: (roomId: string) => [...liveKeys.all, "room", roomId] as const,
  candidates: (spaceId: string) =>
    [...liveKeys.all, "speakers", spaceId] as const,
};

export const useLiveRooms = (spaceId: string, tab: LiveTab) =>
  useQuery({
    queryKey: liveKeys.rooms(spaceId, tab),
    queryFn: () => liveService.listRooms(spaceId, tab),
  });

export const useLiveRoom = (roomId: string) =>
  useQuery({
    queryKey: liveKeys.room(roomId),
    queryFn: () => liveService.getRoom(roomId),
    staleTime: Infinity,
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
