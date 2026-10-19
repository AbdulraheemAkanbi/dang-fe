import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { membersService } from "../api/members.service";
import type { MemberFilters, MemberStatus, MessageInput, NewMemberInput, PlanId } from "../types";

export const memberKeys = {
  all: ["members"] as const,
  overview: (from: string, to: string) => [...memberKeys.all, "overview", from, to] as const,
  list: (f: MemberFilters) => [...memberKeys.all, "list", f] as const,
  detail: (id: string) => [...memberKeys.all, "detail", id] as const,
};

export function useMembersOverview(range: { from: string; to: string }) {
  return useQuery({
    queryKey: memberKeys.overview(range.from, range.to),
    queryFn: () => membersService.overview(range),
    placeholderData: keepPreviousData,
  });
}

export function useMemberList(f: MemberFilters) {
  return useQuery({ queryKey: memberKeys.list(f), queryFn: () => membersService.list(f), placeholderData: keepPreviousData });
}

/** Grid view: "Load More" appends pages. */
export function useMemberPages(f: Omit<MemberFilters, "page">) {
  return useInfiniteQuery({
    queryKey: [...memberKeys.all, "pages", f] as const,
    queryFn: ({ pageParam }) => membersService.list({ ...f, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

export function useMember(id: string) {
  return useQuery({ queryKey: memberKeys.detail(id), queryFn: () => membersService.get(id) });
}

/** Member data feeds the lists, overview and detail page, so refresh the whole module after a change. */
function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: memberKeys.all });
}

export function useCreateMember() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (input: NewMemberInput) => membersService.create(input), onSuccess });
}

export function useImportMembers() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (rows: NewMemberInput[]) => membersService.import(rows), onSuccess });
}

export function useSetMemberStatus() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: MemberStatus }) => membersService.setStatus(id, status), onSuccess });
}

export function useChangePlan() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, plan }: { id: string; plan: PlanId }) => membersService.changePlan(id, plan), onSuccess });
}

export function useSendMessage() {
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: MessageInput }) => membersService.sendMessage(id, input) });
}

export function useWarnMember() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string }) => membersService.warn(id, reason), onSuccess });
}

export function useResetPassword() {
  return useMutation({ mutationFn: (id: string) => membersService.resetPassword(id) });
}

export function useSetTwoFactor() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => membersService.setTwoFactor(id, enabled), onSuccess });
}

export function useRevokeSession() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: ({ id, sessionId }: { id: string; sessionId: string }) => membersService.revokeSession(id, sessionId), onSuccess });
}
