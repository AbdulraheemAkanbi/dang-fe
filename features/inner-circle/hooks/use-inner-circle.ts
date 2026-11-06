import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { create } from "zustand";
import { innerCircleService } from "../api/inner-circle.service";
import type {
  IcMemberFilters,
  MeetingInput,
  MeetingStatus,
  RangePreset,
  SendMessageInput,
} from "../types";

export const icKeys = {
  all: ["inner-circle"] as const,
  overview: (range: RangePreset) => [...icKeys.all, "overview", range] as const,
  chat: () => [...icKeys.all, "chat"] as const,
  messages: () => [...icKeys.all, "messages"] as const,
  schedules: () => [...icKeys.all, "schedules"] as const,
  meetings: (status: string) => [...icKeys.all, "meetings", status] as const,
  members: (f: IcMemberFilters) => [...icKeys.all, "members", f] as const,
};

/** Header controls (date range, Create Meeting drawer) shared across tabs. */
export const useInnerCircleUi = create<{
  range: RangePreset;
  setRange: (range: RangePreset) => void;
  meetingOpen: boolean;
  setMeetingOpen: (open: boolean) => void;
}>((set) => ({
  range: "30d",
  setRange: (range) => set({ range }),
  meetingOpen: false,
  setMeetingOpen: (meetingOpen) => set({ meetingOpen }),
}));

export const useIcOverview = (range: RangePreset) =>
  useQuery({
    queryKey: icKeys.overview(range),
    queryFn: () => innerCircleService.getOverview(range),
    placeholderData: keepPreviousData,
  });

export const useChat = () =>
  useQuery({ queryKey: icKeys.chat(), queryFn: () => innerCircleService.getChat() });

export const useMessages = () =>
  useQuery({ queryKey: icKeys.messages(), queryFn: () => innerCircleService.listMessages() });

export const useSchedules = () =>
  useQuery({ queryKey: icKeys.schedules(), queryFn: () => innerCircleService.listSchedules() });

export const useMeetings = (status: Exclude<MeetingStatus, "ended">) =>
  useQuery({
    queryKey: icKeys.meetings(status),
    queryFn: () => innerCircleService.listMeetings(status),
  });

export const useIcMembers = (f: IcMemberFilters) =>
  useQuery({
    queryKey: icKeys.members(f),
    queryFn: () => innerCircleService.listMembers(f),
    placeholderData: keepPreviousData,
  });

function useIcMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: icKeys.all }),
  });
}

export const useSendMessage = () =>
  useIcMutation((input: SendMessageInput) => innerCircleService.sendMessage(input));

export const useToggleReaction = () =>
  useIcMutation((v: { messageId: string; emoji: string }) =>
    innerCircleService.toggleReaction(v.messageId, v.emoji)
  );

export const useToggleScheduleReminder = () =>
  useIcMutation((id: string) => innerCircleService.toggleScheduleReminder(id));

export const useCreateMeeting = () =>
  useIcMutation((input: MeetingInput) => innerCircleService.createMeeting(input));

export const useToggleMeetingReminder = () =>
  useIcMutation((id: string) => innerCircleService.toggleMeetingReminder(id));

export const useToggleMeetingLike = () => useIcMutation((id: string) => innerCircleService.toggleMeetingLike(id));

export const useRemoveIcMember = () =>
  useIcMutation((id: string) => innerCircleService.removeMember(id));
