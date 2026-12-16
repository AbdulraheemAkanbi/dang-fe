import type { NotificationPreferences } from "../types";

/** The settings page is still mock: the API has no admin notification preferences. */
export const preferencesStore: NotificationPreferences = {
  emailDayBefore: true,
  smsTwoHoursBefore: true,
  twoStepSignIn: false,
  reminderEmail: "names@gmail.com",
  reminderPhone: "+234 917 555 0142",
  passwordChangedAt: "2026-10-02T09:00:00.000Z",
  googleConnected: false,
};
