export interface Device {
  id: string;
  name: string;
  place: string;
  /** ISO, or null for "now" (this device). */
  lastSeenAt: string | null;
  current: boolean;
}

export interface Account {
  name: string;
  email: string;
  avatarUrl?: string;
  /** Shown as a badge ("Super admin"). Only the owner can change it. */
  role: string;
  timezone: string;
  passwordChangedAt: string;
  twoFactor: boolean;
  devices: Device[];
  /** Server time, for "62 days ago" without reading the clock in render. */
  now: number;
}

export interface AccountPatch {
  name?: string;
  email?: string;
  timezone?: string;
}

export type InboxKind = "mention" | "assigned" | "reply" | "update";
export type InboxFilter = "all" | "mention" | "assigned" | "reply";
export type InboxIcon = "report" | "ticket" | "mention" | "content" | "invite" | "flag";

export interface InboxItem {
  id: string;
  kind: InboxKind;
  icon: InboxIcon;
  title: string;
  detail: string;
  at: string;
  read: boolean;
  href: string;
}

export interface Inbox {
  items: InboxItem[];
  /** Unread per filter. */
  counts: Record<InboxFilter, number>;
  unread: number;
  now: number;
}

export type UrgentKind = "crisis" | "promise" | "strike";

export interface UrgentItem {
  id: string;
  kind: UrgentKind;
  title: string;
  detail: string;
  href: string;
}

/** Counts for the badges in the profile rail and the avatar dot. */
export interface AccountSummary {
  unread: number;
  urgent: number;
}
