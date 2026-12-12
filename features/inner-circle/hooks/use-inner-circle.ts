import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { create } from "zustand";
import { activeRules, innerCircleService } from "@/services/inner-circle.service";
import type {
  ChatSummary,
  CircleSettings,
  FlagOutcome,
  IcMemberFilters,
  MeetingInput,
  MeetingTab,
  MuteHours,
  NamedRuleInput,
  RulesSummary,
  SendMessageInput,
  StrikeInput,
} from "../types";

export const icKeys = {
  all: ["inner-circle"] as const,
  overview: () => [...icKeys.all, "overview"] as const,
  chat: () => [...icKeys.all, "chat"] as const,
  channel: () => [...icKeys.chat(), "channel"] as const,
  starred: () => [...icKeys.chat(), "starred"] as const,
  search: (q: string) => [...icKeys.chat(), "search", q] as const,
  flags: (f: object) => [...icKeys.chat(), "flags", f] as const,
  meetings: (tab: string, q = "") => [...icKeys.all, "meetings", tab, q] as const,
  meeting: (id: string) => [...icKeys.all, "meeting", id] as const,
  members: (f: IcMemberFilters) => [...icKeys.all, "members", f] as const,
  settings: () => [...icKeys.all, "settings"] as const,
  rules: () => [...icKeys.all, "rules"] as const,
  named: (days: number) => [...icKeys.all, "named", days] as const,
  strikes: (id: string) => [...icKeys.all, "strikes", id] as const,
};

/** Header controls and drawers shared across tabs. */
export const useInnerCircleUi = create<{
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
  meetingOpen: false,
  editingMeetingId: null,
  setMeetingOpen: (meetingOpen, editingMeetingId = null) => set({ meetingOpen, editingMeetingId: meetingOpen ? editingMeetingId : null }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  strikesFor: null,
  setStrikesFor: (strikesFor) => set({ strikesFor }),
}));

function useIcMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>, scope: QueryKey = icKeys.all) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: scope }) });
}

/* ---------- Overview ---------- */

export const useIcOverview = () => useQuery({ queryKey: icKeys.overview(), queryFn: () => innerCircleService.overview() });

/* ---------- Chat ---------- */

/** How often the chat refetches (Stream is read over REST, without a websocket). */
const CHAT_POLL = 5_000;

export const useStarred = () => useQuery({ queryKey: icKeys.starred(), queryFn: () => innerCircleService.starred() });

/** The circle chat with your stars merged in, plus the header numbers. */
export function useCircleChat() {
  const channel = useQuery({ queryKey: icKeys.channel(), queryFn: () => innerCircleService.channel(), refetchInterval: CHAT_POLL });
  const { data: starred } = useStarred();
  const { data: overview } = useIcOverview();
  const stars = new Set((starred ?? []).map((s) => s.id));
  const messages = (channel.data?.messages ?? []).filter((m) => !m.deleted).map((m) => (stars.has(m.id) ? { ...m, starred: true } : m));
  const summary: ChatSummary | undefined =
    channel.data || overview
      ? {
          name: overview?.name ?? "Inner Circle",
          people: channel.data?.members || overview?.members || 0,
          activeNow: channel.data?.watchers ?? 0,
          lastMessageAt: messages.at(-1)?.at,
        }
      : undefined;
  return { messages, summary, isPending: channel.isPending, error: channel.error };
}

export const useChatSearch = (q: string) =>
  useQuery({ queryKey: icKeys.search(q), queryFn: () => innerCircleService.search(q), enabled: q.trim().length >= 2, placeholderData: keepPreviousData });

export const useChatFlags = (f: { reviewed?: boolean; outcome?: FlagOutcome } = {}) =>
  useQuery({ queryKey: icKeys.flags(f), queryFn: () => innerCircleService.flags(f) });

export const useSendMessage = () => useIcMutation((input: SendMessageInput) => innerCircleService.sendMessage(input), icKeys.chat());
export const useToggleReaction = () =>
  useIcMutation((v: { messageId: string; emoji: string; on: boolean }) => innerCircleService.react(v.messageId, v.emoji, v.on), icKeys.chat());
export const usePinMessage = () => useIcMutation((v: { id: string; pinned: boolean }) => innerCircleService.pinMessage(v.id, v.pinned), icKeys.chat());
export const useStarMessage = () => useIcMutation((v: { id: string; starred: boolean }) => innerCircleService.starMessage(v.id, v.starred), icKeys.chat());
export const useDeleteMessage = () => useIcMutation((id: string) => innerCircleService.deleteMessage(id), icKeys.chat());
export const useRestoreMessage = () => useIcMutation((id: string) => innerCircleService.restoreMessage(id), icKeys.chat());
export const useReviewFlag = () => useIcMutation((id: string) => innerCircleService.reviewFlag(id), icKeys.chat());
export const useSyncChat = () => useIcMutation(() => innerCircleService.syncChat(), icKeys.chat());

/* ---------- Meetings ---------- */

export const useMeetings = (tab: MeetingTab | "all", q = "") =>
  useQuery({ queryKey: icKeys.meetings(tab, q), queryFn: () => innerCircleService.listMeetings(tab, q), placeholderData: keepPreviousData });

export const useMeetingById = (id: string | null) =>
  useQuery({ queryKey: icKeys.meeting(id ?? ""), queryFn: () => innerCircleService.getMeeting(id ?? ""), enabled: id !== null });

export const useCreateMeeting = () => useIcMutation((input: MeetingInput) => innerCircleService.createMeeting(input));
export const useUpdateMeeting = () => useIcMutation((v: { id: string; input: Partial<MeetingInput> }) => innerCircleService.updateMeeting(v.id, v.input));
export const usePublishMeeting = () => useIcMutation((v: { id: string; notifyMembers: boolean }) => innerCircleService.publishMeeting(v.id, v.notifyMembers));
export const useDeleteMeeting = () => useIcMutation((id: string) => innerCircleService.deleteMeeting(id));
export const useRemindMeeting = () => useIcMutation((v: { id: string; message?: string }) => innerCircleService.remindMeeting(v.id, v.message));
export const useEndSession = () => useIcMutation((id: string) => innerCircleService.endMeeting(id));
export const useCancelSession = () =>
  useIcMutation((v: { id: string; reason: string; notifyMembers: boolean }) => innerCircleService.cancelMeeting(v.id, v.reason, v.notifyMembers));
export const useJoinMeeting = () => useMutation({ mutationFn: (id: string) => innerCircleService.joinMeeting(id) });
export const useMeetingRecording = () => useMutation({ mutationFn: (id: string) => innerCircleService.recordingUrl(id) });

/* ---------- Members ---------- */

export const useIcMembers = (f: IcMemberFilters) =>
  useQuery({ queryKey: icKeys.members(f), queryFn: () => innerCircleService.listMembers(f), placeholderData: keepPreviousData });

export const useSetCircleAdmin = () => useIcMutation((v: { id: string; admin: boolean }) => innerCircleService.setCircleAdmin(v.id, v.admin));
export const useMuteMember = () => useIcMutation((v: { id: string; hours?: MuteHours }) => innerCircleService.mute(v.id, v.hours));
export const useUnmuteMember = () => useIcMutation((id: string) => innerCircleService.unmute(id));
export const useSuspendInCircle = () => useIcMutation((v: { id: string; reason: string; days?: number }) => innerCircleService.suspend(v.id, v.reason, v.days));
export const useLiftCircleSuspension = () => useIcMutation((id: string) => innerCircleService.liftSuspension(id));
export const useRemoveIcMember = () => useIcMutation((v: { id: string; reason?: string }) => innerCircleService.removeMember(v.id, v.reason));
export const useRestoreIcMember = () => useIcMutation((id: string) => innerCircleService.restoreMember(id));

export const useMemberStrikes = (id: string | null) =>
  useQuery({ queryKey: icKeys.strikes(id ?? ""), queryFn: () => innerCircleService.memberStrikes(id ?? ""), enabled: id !== null });
export const useAddStrike = () => useIcMutation((v: { id: string; strike: StrikeInput }) => innerCircleService.addStrike(v.id, v.strike));
export const useClearStrikes = () => useIcMutation((id: string) => innerCircleService.clearStrikes(id));

/* ---------- Settings and rules ---------- */

export const useCircleSettings = () => useQuery({ queryKey: icKeys.settings(), queryFn: () => innerCircleService.settings() });

export const useCircleRules = () =>
  useQuery({
    queryKey: icKeys.rules(),
    queryFn: async (): Promise<RulesSummary> => {
      const [settings, defaulters, named] = await Promise.all([
        innerCircleService.settings(),
        innerCircleService.defaulters(),
        innerCircleService.namedRules(7).catch(() => []),
      ]);
      return {
        settings,
        activeRules: activeRules(settings, named.filter((r) => r.published).length),
        defaulters: defaulters.items,
        counts: defaulters.counts,
      };
    },
  });

export const useUpdateCircleSettings = () => useIcMutation((patch: Partial<CircleSettings>) => innerCircleService.updateSettings(patch));

export const useNamedRules = (days: 7 | 30) => useQuery({ queryKey: icKeys.named(days), queryFn: () => innerCircleService.namedRules(days) });
export const useAddNamedRule = () => useIcMutation((v: { rule: NamedRuleInput; publish: boolean }) => innerCircleService.addNamedRule(v.rule, v.publish));
export const useUpdateNamedRule = () => useIcMutation((v: { id: string; rule: Partial<NamedRuleInput> }) => innerCircleService.updateNamedRule(v.id, v.rule));
export const useDeleteNamedRule = () => useIcMutation((id: string) => innerCircleService.deleteNamedRule(id));
export const usePublishNamedRule = () => useIcMutation((v: { id: string; published: boolean }) => innerCircleService.publishNamedRule(v.id, v.published));
export const useReorderNamedRules = () => useIcMutation((ids: string[]) => innerCircleService.reorderNamedRules(ids));
