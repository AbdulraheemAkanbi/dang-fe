export type NotificationCategory = "members" | "payments" | "learning-hub" | "spaces" | "events";

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export type NotificationSort = "newest" | "oldest";

export interface NotificationFilters {
  category: NotificationCategory | "all";
  search: string;
  sort: NotificationSort;
}

export interface NotificationList {
  items: AppNotification[];
  /** Unread counts per category (search applied, category filter not). */
  unread: Record<NotificationCategory | "all", number>;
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
