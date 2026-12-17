import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { messagesService as svc } from "@/services/messages.service";
import type { ConversationKind, SendInput } from "../types";

export const dmKeys = {
  all: ["messages"] as const,
  list: (search: string, kind: string) => [...dmKeys.all, "list", search, kind] as const,
  unread: () => [...dmKeys.all, "unread"] as const,
  conversation: (id: string) => [...dmKeys.all, "conversation", id] as const,
  people: (search: string) => [...dmKeys.all, "people", search] as const,
};

export const useConversations = (search: string, kind: ConversationKind | "all" | "unread") =>
  useQuery({ queryKey: dmKeys.list(search, kind), queryFn: () => svc.list(search, kind), placeholderData: keepPreviousData, refetchInterval: 15_000 });
/** Topbar badge. Refreshes every 30s so new messages show without a reload (no websocket). */
export const useUnreadMessages = () => useQuery({ queryKey: dmKeys.unread(), queryFn: () => svc.unreadCount(), refetchInterval: 30_000 });
export const useConversation = (id: string | null) =>
  useQuery({ queryKey: dmKeys.conversation(id ?? ""), queryFn: () => svc.get(id ?? ""), enabled: id !== null, refetchInterval: 5_000 });
export const usePeople = (search: string, enabled: boolean) =>
  useQuery({ queryKey: dmKeys.people(search), queryFn: () => svc.directory(search), enabled, placeholderData: keepPreviousData });

function useDmMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: dmKeys.all }) });
}

export const useMarkRead = () => useDmMutation((id: string) => svc.markRead(id));
export const useSendDm = () => useDmMutation((v: { id: string; input: SendInput }) => svc.send(v.id, v.input));
export const useReactDm = () => useDmMutation((v: { id: string; messageId: string; emoji: string; on: boolean }) => svc.react(v.id, v.messageId, v.emoji, v.on));
export const useMuteConversation = () => useDmMutation((v: { id: string; muted: boolean }) => svc.setMuted(v.id, v.muted));
/** Not a cache change, so nothing to refresh. */
export const useStartCall = () => useMutation({ mutationFn: (id: string) => svc.call(id) });
export const useOpenConversation = () => useDmMutation((v: { kind: ConversationKind; personId: string }) => svc.open(v.kind, v.personId));
