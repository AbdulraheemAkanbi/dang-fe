import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsService } from "../api/notifications.service";
import type { NotificationFilters, NotificationPreferences } from "../types";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (filters: NotificationFilters) => [...notificationKeys.all, "list", filters] as const,
  preferences: () => [...notificationKeys.all, "preferences"] as const,
};

export function useNotifications(filters: NotificationFilters) {
  return useQuery({
    queryKey: notificationKeys.list(filters),
    queryFn: () => notificationsService.list(filters),
    placeholderData: keepPreviousData,
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => notificationsService.markRead(ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...notificationKeys.all, "list"] }),
  });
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
