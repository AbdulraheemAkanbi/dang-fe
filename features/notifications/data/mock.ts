import type { AppNotification, NotificationCategory, NotificationPreferences } from "../types";

const hoursAgo = (h: number): string => new Date(Date.now() - h * 3_600_000).toISOString();

const SEED: { category: NotificationCategory; title: string; body: string }[] = [
  { category: "members", title: "10 New Members joined DANG!", body: "Amara Johnson, Bisola Aileyeso, Anna Badmus, Aisha Lawal and 6 others joined 🎉" },
  { category: "payments", title: "Subscription payment received", body: "Olayinka Ademola renewed the Inner Circle plan (₦25,000)." },
  { category: "learning-hub", title: "Course completed", body: "Maya Patel completed the Investing 101 course." },
  { category: "spaces", title: "New discussion in Wealth Building", body: "12 new replies were added to “Saving for your first home”." },
  { category: "events", title: "Event starting soon", body: "Brand Building Masterclass starts in 2 hours. 84 members registered." },
  { category: "payments", title: "Payment failed", body: "Ngozi Okafor's card was declined for the Growth plan renewal." },
  { category: "members", title: "Membership upgraded", body: "Temi Bello upgraded from Essential to Growth." },
  { category: "events", title: "New event registration", body: "24 members registered for the Wellness Circle Hangout." },
  { category: "learning-hub", title: "New lesson published", body: "“Budgeting Basics” was added to Money Matters." },
  { category: "spaces", title: "Post reported", body: "A post in Career & Growth was reported for review." },
];

const OFFSETS = [0.2, 0.5, 3, 6, 26, 30, 34, 40, 75, 80, 96, 100, 130, 150, 170, 200, 230, 260, 300, 340];

export const notificationStore: AppNotification[] = OFFSETS.map((h, i) => {
  const seed = SEED[i % SEED.length] ?? SEED[0]!;
  return { id: `n${i + 1}`, ...seed, createdAt: hoursAgo(h), read: i >= 12 };
});

export const preferencesStore: NotificationPreferences = {
  emailDayBefore: true,
  smsTwoHoursBefore: true,
  twoStepSignIn: false,
  reminderEmail: "names@gmail.com",
  reminderPhone: "+234 917 555 0142",
  passwordChangedAt: "2026-10-02T09:00:00.000Z",
  googleConnected: false,
};
