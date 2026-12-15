import { CURRENT_ADMIN } from "@/config/current-admin";
import type { Account } from "../types";

const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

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
