import { apiRequest, isMockMode } from "@/lib/api-client";
import { preferencesStore } from "../data/mock";
import type { NotificationPreferences } from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Settings page only (still mock: the API has no admin notification preferences;
 * `/notifications/preferences` is the member app's push switches). The list itself is
 * `inboxService.feed` (`/admin/inbox/feed`).
 */
export const notificationsService = {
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
