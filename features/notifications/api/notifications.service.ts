import { apiRequest, isMockMode } from "@/lib/api-client";
import { notificationStore, preferencesStore } from "../data/mock";
import type {
  NotificationCategory,
  NotificationFilters,
  NotificationList,
  NotificationPreferences,
} from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const CATEGORIES: NotificationCategory[] = ["members", "payments", "learning-hub", "spaces", "events"];

export const notificationsService = {
  async list(filters: NotificationFilters): Promise<NotificationList> {
    if (!isMockMode) return apiRequest<NotificationList>("/notifications", { query: { ...filters } });
    await delay();
    const q = filters.search.trim().toLowerCase();
    const matching = notificationStore.filter(
      (n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
    const unread = Object.fromEntries([
      ["all", matching.filter((n) => !n.read).length],
      ...CATEGORIES.map((c) => [c, matching.filter((n) => !n.read && n.category === c).length]),
    ]) as NotificationList["unread"];
    const items = matching
      .filter((n) => filters.category === "all" || n.category === filters.category)
      .sort((a, b) =>
        filters.sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt)
      )
      .map((n) => ({ ...n }));
    return { items, unread };
  },

  /** Pass `ids` to mark specific notifications, or omit to mark everything read. */
  async markRead(ids?: string[]): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/notifications/read", { method: "POST", body: { ids } });
    await delay(200);
    notificationStore.forEach((n) => {
      if (!ids || ids.includes(n.id)) n.read = true;
    });
  },

  async getPreferences(): Promise<NotificationPreferences> {
    if (!isMockMode) return apiRequest<NotificationPreferences>("/notifications/preferences");
    await delay(200);
    return { ...preferencesStore };
  },

  async updatePreferences(patch: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    if (!isMockMode)
      return apiRequest<NotificationPreferences>("/notifications/preferences", { method: "PATCH", body: patch });
    await delay(250);
    Object.assign(preferencesStore, patch);
    return { ...preferencesStore };
  },
};
