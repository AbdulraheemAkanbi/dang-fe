import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { announcementsService } from "@/services/announcements.service";
import { supportService } from "@/services/support.service";
import { helpService as svc } from "@/services/help.service";
import type { Announcement, AnnouncementFilters, AnnouncementInput, Attachment, Audience, HelpCategory, HelpQuestionInput, TicketFilters, TicketOutcome, TicketPriority } from "../types";

export const commsKeys = {
  all: ["communications"] as const,
  stats: () => [...commsKeys.all, "stats"] as const,
  announcements: (f: AnnouncementFilters) => [...commsKeys.all, "announcements", f] as const,
  announcement: (id: string) => [...commsKeys.all, "announcement", id] as const,
  supportStats: () => [...commsKeys.all, "support-stats"] as const,
  tickets: (f: TicketFilters) => [...commsKeys.all, "tickets", f] as const,
  ticket: (id: string) => [...commsKeys.all, "ticket", id] as const,
  agents: () => [...commsKeys.all, "agents"] as const,
  savedReplies: () => [...commsKeys.all, "saved-replies"] as const,
  reach: (a: Audience) => [...commsKeys.all, "reach", a] as const,
  helpStats: () => [...commsKeys.all, "help-stats"] as const,
  categories: () => [...commsKeys.all, "categories"] as const,
  questions: (categoryId: string, search: string) => [...commsKeys.all, "questions", categoryId, search] as const,
};

export const useCommsStats = () => useQuery({ queryKey: commsKeys.stats(), queryFn: announcementsService.stats });
export const useAnnouncements = (f: AnnouncementFilters) =>
  useQuery({ queryKey: commsKeys.announcements(f), queryFn: () => announcementsService.list(f), placeholderData: keepPreviousData });
export const useAnnouncement = (id: string | null) =>
  useQuery({ queryKey: commsKeys.announcement(id ?? ""), queryFn: () => announcementsService.get(id ?? ""), enabled: id !== null });
/** Members an audience reaches (`/admin/announcements/audience`). */
export const useAudienceReach = (a: Audience, enabled = true) =>
  useQuery({ queryKey: commsKeys.reach(a), queryFn: () => announcementsService.reach(a), enabled: enabled && (a.kind !== "tiers" || a.tiers.length > 0) && (a.kind !== "space" || Boolean(a.spaceId)), staleTime: 60_000, placeholderData: keepPreviousData });

export const useSupportStats = () => useQuery({ queryKey: commsKeys.supportStats(), queryFn: supportService.stats });
export const useTickets = (f: TicketFilters) => useQuery({ queryKey: commsKeys.tickets(f), queryFn: () => supportService.list(f), placeholderData: keepPreviousData });
export const useTicket = (id: string) => useQuery({ queryKey: commsKeys.ticket(id), queryFn: () => supportService.get(id) });
export const useSupportAgents = () => useQuery({ queryKey: commsKeys.agents(), queryFn: supportService.assignees, staleTime: 5 * 60_000 });
export const useSavedReplies = (enabled = true) => useQuery({ queryKey: commsKeys.savedReplies(), queryFn: supportService.savedReplies, enabled });

export const useHelpStats = () => useQuery({ queryKey: commsKeys.helpStats(), queryFn: ({ signal }) => svc.stats(signal) });
export const useCategories = (enabled = true) => useQuery({ queryKey: commsKeys.categories(), queryFn: ({ signal }) => svc.categories(signal), enabled });
export const useQuestions = (categoryId: string | null, search: string) =>
  useQuery({ queryKey: commsKeys.questions(categoryId ?? "", search), queryFn: ({ signal }) => svc.questions(categoryId ?? "", search, signal), enabled: categoryId !== null, placeholderData: keepPreviousData });

function useCommsMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: commsKeys.all }) });
}

export const useSaveAnnouncement = () =>
  useCommsMutation((v: { id: string | null; input: AnnouncementInput; current?: Announcement }) => announcementsService.save(v.id, v.input, v.current));
export const useUnschedule = () => useCommsMutation((id: string) => announcementsService.cancel(id));
export const useRetryAnnouncement = () => useCommsMutation((id: string) => announcementsService.retry(id));
export const useDuplicateAnnouncement = () => useCommsMutation((id: string) => announcementsService.duplicate(id));
export const useDeleteAnnouncement = () => useCommsMutation((id: string) => announcementsService.remove(id));

export const useUpdateTicket = () =>
  useCommsMutation((v: { id: string; priority?: TicketPriority; categoryId?: string; assigneeId?: string | null }) => supportService.update(v.id, v));
export const useAssignToMe = () => useCommsMutation((id: string) => supportService.assignToMe(id));
export const useReply = () =>
  useCommsMutation((v: { id: string; body: string; internal: boolean; attachments: Attachment[]; resolve: boolean; outcome?: TicketOutcome }) => supportService.reply(v.id, v));
export const useResolveTicket = () => useCommsMutation((v: { id: string; closing: string; outcome: TicketOutcome }) => supportService.resolve(v.id, v.closing, v.outcome));
export const useAddSavedReply = () => useCommsMutation((v: { title: string; body: string }) => supportService.addSavedReply(v));
export const useUpdateSavedReply = () => useCommsMutation((v: { id: string; title?: string; body?: string }) => supportService.updateSavedReply(v.id, v));
export const useDeleteSavedReply = () => useCommsMutation((id: string) => supportService.deleteSavedReply(id));

export const useSaveCategory = () => useCommsMutation((v: { id: string | null; values: Omit<HelpCategory, "id"> }) => svc.saveCategory(v.id, v.values));
export const useDeleteCategory = () => useCommsMutation((id: string) => svc.deleteCategory(id));
export const useReorderCategories = () => useCommsMutation((ids: string[]) => svc.reorderCategories(ids));
export const useCreateQuestion = () => useCommsMutation((v: HelpQuestionInput & { publish: boolean }) => svc.createQuestion(v));
/** Saves the text (and category), then publishes or unpublishes when `status` changes it. */
export const useSaveQuestion = () =>
  useCommsMutation(async (v: { id: string; patch: Partial<HelpQuestionInput>; publish?: boolean }) => {
    let q = Object.keys(v.patch).length ? await svc.updateQuestion(v.id, v.patch) : null;
    if (v.publish === true) q = await svc.publish(v.id);
    if (v.publish === false) q = await svc.unpublish(v.id);
    return q;
  });
export const useDuplicateQuestion = () => useCommsMutation((id: string) => svc.duplicate(id));
export const useDeleteQuestion = () => useCommsMutation((id: string) => svc.deleteQuestion(id));
export const useReorderQuestions = () => useCommsMutation((v: { categoryId: string; ids: string[] }) => svc.reorderQuestions(v.categoryId, v.ids));
