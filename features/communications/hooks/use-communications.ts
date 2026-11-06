import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { communicationsService as svc } from "../api/communications.service";
import type { AnnouncementFilters, AnnouncementInput, Attachment, HelpCategory, HelpQuestion, TicketFilters, TicketPriority } from "../types";

export const commsKeys = {
  all: ["communications"] as const,
  stats: () => [...commsKeys.all, "stats"] as const,
  announcements: (f: AnnouncementFilters) => [...commsKeys.all, "announcements", f] as const,
  announcement: (id: string) => [...commsKeys.all, "announcement", id] as const,
  supportStats: () => [...commsKeys.all, "support-stats"] as const,
  tickets: (f: TicketFilters) => [...commsKeys.all, "tickets", f] as const,
  ticket: (id: string) => [...commsKeys.all, "ticket", id] as const,
  helpStats: () => [...commsKeys.all, "help-stats"] as const,
  categories: () => [...commsKeys.all, "categories"] as const,
  questions: (categoryId: string, search: string) => [...commsKeys.all, "questions", categoryId, search] as const,
};

export const useCommsStats = () => useQuery({ queryKey: commsKeys.stats(), queryFn: () => svc.getStats() });
export const useAnnouncements = (f: AnnouncementFilters) =>
  useQuery({ queryKey: commsKeys.announcements(f), queryFn: () => svc.listAnnouncements(f), placeholderData: keepPreviousData });
export const useAnnouncement = (id: string | null) =>
  useQuery({ queryKey: commsKeys.announcement(id ?? ""), queryFn: () => svc.getAnnouncement(id ?? ""), enabled: id !== null });

export const useSupportStats = () => useQuery({ queryKey: commsKeys.supportStats(), queryFn: () => svc.supportStats() });
export const useTickets = (f: TicketFilters) => useQuery({ queryKey: commsKeys.tickets(f), queryFn: () => svc.listTickets(f), placeholderData: keepPreviousData });
export const useTicket = (id: string) => useQuery({ queryKey: commsKeys.ticket(id), queryFn: () => svc.getTicket(id) });

export const useHelpStats = () => useQuery({ queryKey: commsKeys.helpStats(), queryFn: () => svc.helpStats() });
export const useCategories = (enabled = true) => useQuery({ queryKey: commsKeys.categories(), queryFn: () => svc.listCategories(), enabled });
export const useQuestions = (categoryId: string | null, search: string) =>
  useQuery({ queryKey: commsKeys.questions(categoryId ?? "", search), queryFn: () => svc.listQuestions(categoryId ?? "", search), enabled: categoryId !== null, placeholderData: keepPreviousData });

function useCommsMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: commsKeys.all }) });
}

export const useSaveAnnouncement = () => useCommsMutation((v: { id: string | null; input: AnnouncementInput }) => svc.saveAnnouncement(v.id, v.input));
export const useUnschedule = () => useCommsMutation((id: string) => svc.unschedule(id));
export const useDuplicateAnnouncement = () => useCommsMutation((id: string) => svc.duplicate(id));
export const useDeleteAnnouncement = () => useCommsMutation((id: string) => svc.deleteAnnouncement(id));

export const useUpdateTicket = () => useCommsMutation((v: { id: string; priority?: TicketPriority; assigneeId?: string | null }) => svc.updateTicket(v.id, v));
export const useReply = () =>
  useCommsMutation((v: { id: string; body: string; internal: boolean; attachments: Attachment[]; resolve: boolean }) => svc.reply(v.id, v.body, v.internal, v.attachments, v.resolve));
export const useResolveTicket = () => useCommsMutation((v: { id: string; closing: string }) => svc.resolve(v.id, v.closing));
export const useReopenTicket = () => useCommsMutation((id: string) => svc.reopen(id));

export const useSaveCategory = () => useCommsMutation((v: { id: string | null; values: Omit<HelpCategory, "id"> }) => svc.saveCategory(v.id, v.values));
export const useCreateQuestion = () => useCommsMutation((categoryId: string) => svc.createQuestion(categoryId));
export const useSaveQuestion = () =>
  useCommsMutation((v: { id: string; patch: Partial<Pick<HelpQuestion, "question" | "answer" | "status" | "categoryId">> }) => svc.saveQuestion(v.id, v.patch));
export const useDuplicateQuestion = () => useCommsMutation((id: string) => svc.duplicateQuestion(id));
export const useDeleteQuestion = () => useCommsMutation((id: string) => svc.deleteQuestion(id));
export const useReorderQuestions = () => useCommsMutation((ids: string[]) => svc.reorderQuestions(ids));
