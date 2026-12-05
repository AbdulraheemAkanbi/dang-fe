import { CURRENT_ADMIN } from "@/config/current-admin";
import { contentStore } from "@/features/content/data/mock";
import type { Account, InboxItem, UrgentItem } from "../types";

const MORNING_HREF = `/content/${contentStore.find((c) => c.title === "Morning reflection: on rest")?.id ?? ""}`;

const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
/** Today at a Lagos clock time (UTC+1). */
const todayAt = (hh: number, mm = 0) => {
  const d = new Date(NOW);
  d.setUTCHours(hh - 1, mm, 0, 0);
  return d.toISOString();
};

export const ACCOUNT_TIMEZONES = [
  { value: "Africa/Lagos", label: "Lagos · WAT (GMT+1)" },
  { value: "Africa/Accra", label: "Accra · GMT (GMT+0)" },
  { value: "Europe/London", label: "London · GMT (GMT+0)" },
  { value: "Africa/Nairobi", label: "Nairobi · EAT (GMT+3)" },
  { value: "America/New_York", label: "New York · EST (GMT-5)" },
  { value: "America/Chicago", label: "Houston · CST (GMT-6)" },
] as const;

export const accountStore: Omit<Account, "now"> = {
  name: CURRENT_ADMIN.name,
  email: CURRENT_ADMIN.email,
  avatarUrl: CURRENT_ADMIN.avatarUrl,
  role: CURRENT_ADMIN.superAdmin ? "Super admin" : CURRENT_ADMIN.role,
  timezone: "Africa/Lagos",
  passwordChangedAt: ago(62 * 1440),
  twoFactor: true,
  devices: [
    { id: "dev-mac", name: "MacBook Pro", place: "Lagos", lastSeenAt: null, current: true },
    { id: "dev-iphone", name: "iPhone 15", place: "Lagos", lastSeenAt: ago(120), current: false },
  ],
};

const DESIGNED: InboxItem[] = [
  { id: "in-1", kind: "assigned", icon: "report", title: "MOD-1184 assigned to you", detail: "Ifedayo assigned a harassment report · Wealth Building", at: ago(12), read: false, href: "/community/moderation/reports/MOD-1184" },
  { id: "in-2", kind: "assigned", icon: "ticket", title: "TKT-2041 is waiting on you", detail: "Amara Johnson · payment declined twice", at: ago(40), read: false, href: "/communications/support/TKT-2041" },
  { id: "in-3", kind: "mention", icon: "mention", title: "Ridwan mentioned you", detail: "“@admin can you look at the Directory copy before Friday”", at: ago(120), read: false, href: "/directory" },
  { id: "in-4", kind: "update", icon: "content", title: "Your content went out", detail: "Morning reflection: on rest · 1,880 views so far", at: todayAt(6), read: false, href: MORNING_HREF },
  { id: "in-5", kind: "update", icon: "invite", title: "Ayo Bakare accepted an invite", detail: "Now an Editor. Invited by Ifedayo.", at: ago(1500), read: false, href: "/settings/admins" },
  { id: "in-6", kind: "reply", icon: "flag", title: "A reply on your post was reported", detail: "Zainab Bello · spam · on Morning reflection", at: ago(1560), read: false, href: MORNING_HREF },
];

/** Older items so the filters have something to count (14 unread in all). */
const MORE: Array<Omit<InboxItem, "id" | "at" | "read">> = [
  { kind: "mention", icon: "mention", title: "Nifemi mentioned you", detail: "“@admin the Sunday check in needs a host”", href: "/events" },
  { kind: "assigned", icon: "report", title: "MOD-1181 assigned to you", detail: "Spam report · Side Hustle", href: "/community/moderation/reports/MOD-1181" },
  { kind: "reply", icon: "content", title: "Kemi Adebayo replied to your post", detail: "“This is exactly what I needed today”", href: "/content" },
  { kind: "mention", icon: "mention", title: "Ifedayo mentioned you", detail: "“@admin can we move the masterclass to 7pm?”", href: "/events" },
  { kind: "assigned", icon: "ticket", title: "TKT-2038 is waiting on you", detail: "Funke Alabi · can’t log in after reset", href: "/communications/support/TKT-2038" },
  { kind: "reply", icon: "content", title: "Chioma Eze replied to your post", detail: "“Saving this one”", href: "/content" },
  { kind: "mention", icon: "mention", title: "Ayo mentioned you", detail: "“@admin the event banner is ready for review”", href: "/events" },
  { kind: "assigned", icon: "report", title: "MOD-1183 assigned to you", detail: "Impersonation report · Profile", href: "/community/moderation/reports/MOD-1183" },
  { kind: "assigned", icon: "ticket", title: "TKT-2036 is waiting on you", detail: "Temi Bello · refund question", href: "/communications/support/TKT-2036" },
  { kind: "mention", icon: "mention", title: "Ridwan mentioned you", detail: "“@admin two businesses need verifying”", href: "/directory" },
  { kind: "update", icon: "content", title: "Your announcement was sent", detail: "November masterclass · 2,102 members", href: "/communications" },
];

export const inboxStore: InboxItem[] = [
  ...DESIGNED,
  ...MORE.map((m, i) => ({ ...m, id: `in-${7 + i}`, at: ago(1600 + i * 600), read: i >= 8 })),
];

export const urgentStore: UrgentItem[] = [
  { id: "urg-1", kind: "crisis", title: "Crisis signal, unassigned for 40 minutes", detail: "Confessions · self-harm language · raised 11:04", href: "/community/moderation/crisis/SIG-308" },
  { id: "urg-2", kind: "promise", title: "TKT-2033 breaks its promise in 25 minutes", detail: "Billing · replied to once · Funke Alabi", href: "/communications/support/TKT-2033" },
  { id: "urg-3", kind: "strike", title: "A member hit a third strike", detail: "Zainab Bello · auto-suspended · needs a decision today", href: "/community/moderation/reports/MOD-1181" },
];
