import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { create } from "zustand";
import { innerCircleService } from "../api/inner-circle.service";
import type {
  ChatMessage,
  CircleSettings,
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
  settings: () => [...icKeys.all, "settings"] as const,
  rules: () => [...icKeys.all, "rules"] as const,
  strikes: (id: string) => [...icKeys.all, "strikes", id] as const,
};

/** Header controls (date range, Create Meeting drawer) shared across tabs. */
export const useInnerCircleUi = create<{
  range: RangePreset;
  setRange: (range: RangePreset) => void;
  meetingOpen: boolean;
  /** Set when the drawer edits an existing meeting. */
  editingMeetingId: string | null;
  setMeetingOpen: (open: boolean, editingMeetingId?: string | null) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  /** Member whose strikes drawer is open. */
  strikesFor: string | null;
  setStrikesFor: (id: string | null) => void;
}>((set) => ({
  range: "30d",
  setRange: (range) => set({ range }),
  meetingOpen: false,
  editingMeetingId: null,
  setMeetingOpen: (meetingOpen, editingMeetingId = null) => set({ meetingOpen, editingMeetingId: meetingOpen ? editingMeetingId : null }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  strikesFor: null,
  setStrikesFor: (strikesFor) => set({ strikesFor }),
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

export const useCircleSettings = () => useQuery({ queryKey: icKeys.settings(), queryFn: () => innerCircleService.getSettings() });
export const useCircleRules = () => useQuery({ queryKey: icKeys.rules(), queryFn: () => innerCircleService.rules() });
export const useMemberStrikes = (id: string | null) =>
  useQuery({ queryKey: icKeys.strikes(id ?? ""), queryFn: () => innerCircleService.memberStrikes(id ?? ""), enabled: id !== null });

export const useUpdateCircleSettings = () => useIcMutation((patch: Partial<CircleSettings>) => innerCircleService.updateSettings(patch));
export const usePinMessage = () => useIcMutation((v: { id: string; pinned: boolean }) => innerCircleService.pinMessage(v.id, v.pinned));
export const useStarMessage = () => useIcMutation((v: { id: string; starred: boolean }) => innerCircleService.starMessage(v.id, v.starred));
export const useDeleteMessage = () => useIcMutation((id: string) => innerCircleService.deleteMessage(id));
export const useRestoreMessage = () => useIcMutation((v: { message: ChatMessage; index: number }) => innerCircleService.restoreMessage(v));
export const useSetCircleAdmin = () => useIcMutation((v: { id: string; admin: boolean }) => innerCircleService.setCircleAdmin(v.id, v.admin));
export const useMuteMember = () => useIcMutation((id: string) => innerCircleService.mute(id));
export const useUnmuteMember = () => useIcMutation((id: string) => innerCircleService.unmute(id));
export const useSuspendInCircle = () => useIcMutation((v: { id: string; suspended: boolean }) => innerCircleService.setSuspended(v.id, v.suspended));
export const useRestoreIcMember = () => useIcMutation((id: string) => innerCircleService.restoreMember(id));
export const useClearStrikes = () => useIcMutation((v: { id: string; message?: string }) => innerCircleService.clearStrikes(v.id, v.message));
export const useUpdateMeeting = () => useIcMutation((v: { id: string; input: MeetingInput }) => innerCircleService.updateMeeting(v.id, v.input));
export const useEndSession = () => useIcMutation((id: string) => innerCircleService.endSession(id));
export const useMeetingById = (id: string | null) =>
  useQuery({ queryKey: [...icKeys.all, "meeting", id ?? ""], queryFn: () => innerCircleService.getMeeting(id ?? ""), enabled: id !== null });
