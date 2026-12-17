import type { ActivityTab } from "@/services/inbox.service";

/** Where an item's link points; picks its icon and colour (the API has no category). */
export type NotificationArea = "members" | "payments" | "learning-hub" | "spaces" | "events" | "moderation" | "support" | "general";

export type NotificationSort = "newest" | "oldest";

export interface NotificationFilters {
  /** The feed's activity tab ("activity" = All). */
  tab: ActivityTab;
  search: string;
  unreadOnly: boolean;
  sort: "newest" | "oldest";
  page: number;
}

export interface NotificationPreferences {
  emailDayBefore: boolean;
  smsTwoHoursBefore: boolean;
  twoStepSignIn: boolean;
  reminderEmail: string;
  reminderPhone: string;
  passwordChangedAt: string;
  googleConnected: boolean;
}
