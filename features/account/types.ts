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
  /** Team activity area: MEMBERS, PAYMENTS, LEARNING, SPACES, EVENTS (null for personal items). */
  area?: string;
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
  /** Items in this tab on the server (the panel shows the newest 50). */
  total: number;
  page: number;
  totalPages: number;
  /** Unread per API tab code (all, mentions, …, activity, members, payments, learning, spaces, events). */
  tabUnread: Record<string, number>;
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

export interface SearchHit {
  id: string;
  title: string;
  detail: string;
  href: string;
}

export interface SearchGroup {
  key: string;
  label: string;
  items: SearchHit[];
}

export interface SearchResults {
  groups: SearchGroup[];
  /** Set when the query was an exact code (MEM-, MOD-, TKT-, SIG-): go straight there. */
  jumpTo?: string;
}
