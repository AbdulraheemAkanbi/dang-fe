import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountKeys } from "@/features/account/hooks/use-account";
import type { InboxPreferences } from "@/services/contracts/inbox.contract";
import { inboxService, type ActivityTab } from "@/services/inbox.service";
import { notificationsService } from "../api/notifications.service";
import type { NotificationFilters, NotificationPreferences } from "../types";

export const PAGE_SIZE = 25;

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (filters: NotificationFilters) => [...notificationKeys.all, "list", filters] as const,
  preferences: () => [...notificationKeys.all, "preferences"] as const,
  areas: () => [...notificationKeys.all, "areas"] as const,
};

/** `/admin/inbox/feed?tab=activity|members|…`: what's happening across DANG, with search and pages. */
export function useNotifications(filters: NotificationFilters) {
  return useQuery({
    queryKey: notificationKeys.list(filters),
    queryFn: () => inboxService.activity(filters.tab, { q: filters.search, unread: filters.unreadOnly, sort: filters.sort, page: filters.page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

/** Read state is shared with the avatar Inbox and the topbar badges, so refresh both. */
function useInvalidateInbox() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: notificationKeys.all });
    void qc.invalidateQueries({ queryKey: accountKeys.all });
  };
}

/** Marks the ticked items read (`POST /admin/inbox/feed/read`, 100 per request). */
export function useMarkNotificationsRead() {
  const invalidate = useInvalidateInbox();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await inboxService.markManyRead(ids);
      return { marked: ids.length, failed: 0 };
    },
    onSettled: invalidate,
  });
}

/** Which activity areas notify this person (`/admin/inbox/preferences`). */
export function useNotificationAreas() {
  return useQuery({ queryKey: notificationKeys.areas(), queryFn: ({ signal }) => inboxService.preferences(signal) });
}

/** Optimistic; rolls back if the save fails. Turning one off stops new ones, existing ones stay. */
export function useUpdateNotificationAreas() {
  const qc = useQueryClient();
  const key = notificationKeys.areas();
  return useMutation({
    mutationFn: (patch: InboxPreferences) => inboxService.updatePreferences(patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<InboxPreferences>(key);
      if (previous) qc.setQueryData(key, { ...previous, ...patch });
      return { previous };
    },
    onError: (_e, _patch, context) => {
      if (context?.previous) qc.setQueryData(key, context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/** Marks a whole activity tab read ("activity" = every area). */
export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateInbox();
  return useMutation({ mutationFn: (tab: ActivityTab = "activity") => inboxService.readAllActivity(tab), onSettled: invalidate });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: notificationKeys.preferences(),
    queryFn: () => notificationsService.getPreferences(),
  });
}

/** Optimistic so toggles feel instant; rolls back if the save fails. */
export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  const key = notificationKeys.preferences();
  return useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) => notificationsService.updatePreferences(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<NotificationPreferences>(key);
      if (previous) queryClient.setQueryData(key, { ...previous, ...patch });
      return { previous };
    },
    onError: (_e, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
