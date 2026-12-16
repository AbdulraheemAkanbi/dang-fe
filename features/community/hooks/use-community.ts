import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { communityService, pageMembers } from "../api/community.service";
import type { MemberFilters } from "../schemas/member-filters.schema";
import type { SpaceFilters } from "../schemas/space-filters.schema";
import type {
  MemberRole,
  ModerationDecision,
  SpaceInput,
  SpaceUpdate,
  NewPostInput,
} from "../type";

export const communityKeys = {
  all: ["community"] as const,
  overview: () => [...communityKeys.all, "overview"] as const,
  spaces: (filters: SpaceFilters) =>
    [...communityKeys.all, "spaces", filters] as const,
  space: (id: string) => [...communityKeys.all, "space", id] as const,
  members: (id: string, role: MemberRole, search: string) =>
    [...communityKeys.all, "space", id, "members", role, search] as const,
  candidates: (id: string, search: string) =>
    [...communityKeys.all, "space", id, "candidates", search] as const,
  posts: (id: string) => [...communityKeys.all, "space", id, "posts"] as const,
  pending: (id: string, search: string) =>
    [...communityKeys.all, "space", id, "pending", search] as const,
  sidebar: (id: string) =>
    [...communityKeys.all, "space", id, "sidebar"] as const,
};

export function useCommunityOverview() {
  return useQuery({
    queryKey: communityKeys.overview(),
    queryFn: () => communityService.getOverview(),
  });
}

export function useSpaces(filters: SpaceFilters) {
  return useQuery({
    queryKey: communityKeys.spaces(filters),
    queryFn: () => communityService.listSpaces(filters),
    placeholderData: keepPreviousData,
  });
}

export function useSpace(id: string) {
  return useQuery({
    queryKey: communityKeys.space(id),
    queryFn: () => communityService.getSpace(id),
  });
}

export function useSpaceMembers(id: string, filters: MemberFilters) {
  return useQuery({
    queryKey: communityKeys.members(id, filters.role, filters.search),
    queryFn: () =>
      communityService.listAllMembers(id, filters.role, filters.search),
    // Page and page size are applied here, so they never refetch.
    // Status is ignored: the API has no status field.
    select: (all) => pageMembers(all, { ...filters, status: "all" }),
    placeholderData: keepPreviousData,
  });
}

export function useMemberCandidates(
  id: string,
  search: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: communityKeys.candidates(id, search),
    queryFn: () => communityService.listCandidates(id, search),
    enabled,
  });
}

export function useSpacePosts(id: string) {
  return useQuery({
    queryKey: communityKeys.posts(id),
    queryFn: () => communityService.listPosts(id),
  });
}

export function usePendingPosts(id: string, search: string) {
  return useQuery({
    queryKey: communityKeys.pending(id, search),
    queryFn: () => communityService.listPendingPosts(id, search),
    placeholderData: keepPreviousData,
  });
}

export function useSpaceSidebar(id: string) {
  return useQuery({
    queryKey: communityKeys.sidebar(id),
    queryFn: () => communityService.getSidebar(id),
  });
}

function useCommunityMutation<TVars, TResult>(
  mutationFn: (vars: TVars) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: communityKeys.all }),
  });
}

export const useCreateSpace = () =>
  useCommunityMutation((input: SpaceInput) =>
    communityService.createSpace(input),
  );

export const useUpdateSpace = (id: string) =>
  useCommunityMutation((update: SpaceUpdate) =>
    communityService.updateSpace(id, update),
  );

export function useDeleteSpace(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => communityService.deleteSpace(id),
    onSuccess: async () => {
      // Refetching the deleted space would 404, so drop its own keys and refresh everything else.
      const isThisSpace = (key: readonly unknown[]) =>
        key[1] === "space" && key[2] === id;
      queryClient.removeQueries({ predicate: (q) => isThisSpace(q.queryKey) });
      await queryClient.invalidateQueries({
        queryKey: communityKeys.all,
        predicate: (q) => !isThisSpace(q.queryKey),
      });
    },
  });
}

export const useAddMembers = (id: string) =>
  useCommunityMutation((vars: { userIds: string[]; role: MemberRole }) =>
    communityService.addMembers(id, vars.userIds, vars.role),
  );

export const useRemoveMember = (id: string) =>
  useCommunityMutation((memberId: string) =>
    communityService.removeMember(id, memberId),
  );

export const useSetMemberRole = (id: string) =>
  useCommunityMutation((vars: { memberId: string; role: MemberRole }) =>
    communityService.setMemberRole(id, vars.memberId, vars.role),
  );

export const useCreatePost = (id: string) =>
  useCommunityMutation((input: NewPostInput) =>
    communityService.createPost(id, input),
  );

export const useComposerSuggestions = (id: string) =>
  useQuery({
    queryKey: [...communityKeys.all, "composer", id],
    queryFn: () => communityService.composerSuggestions(id),
    staleTime: 60_000,
  });

export const usePinPost = (id: string) =>
  useCommunityMutation((vars: { postId: string; isPinned: boolean }) =>
    communityService.setPostPinned(id, vars.postId, vars.isPinned),
  );

export const useTogglePostLike = (id: string) =>
  useCommunityMutation((postId: string) =>
    communityService.togglePostLike(id, postId),
  );

export const useTogglePendingLike = (id: string) =>
  useCommunityMutation((postId: string) =>
    communityService.togglePendingLike(id, postId),
  );

export const useModeratePost = (id: string) =>
  useCommunityMutation(
    (vars: { postId: string; decision: ModerationDecision; reason?: string }) =>
      communityService.moderatePost(
        id,
        vars.postId,
        vars.decision,
        vars.reason,
      ),
  );
