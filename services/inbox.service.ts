import type { Inbox, InboxFilter, SearchResults, UrgentItem } from "@/features/account/types";
import { http } from "./core/http-client";

/** The Notifications page's tabs: the feed's team-activity tabs. */
export type ActivityTab = "activity" | "members" | "payments" | "learning" | "spaces" | "events";
import { feedSchema, inboxPreferencesSchema, inboxSummarySchema, searchSchema, TAB_CODE, urgentSchema, type InboxPreferences } from "./contracts/inbox.contract";

/** `/admin/inbox*`, `/admin/urgent` and `/admin/search`: the avatar menu's Inbox and Urgent, and the topbar search. */
export const inboxService = {
  /** Unread Inbox items and open Urgent items, for the badges. */
  async summary(): Promise<{ unread: number; urgent: number; assigned: number }> {
    const [inbox, urgent] = await Promise.all([http.get("/admin/inbox", { schema: inboxSummarySchema }), inboxService.urgent()]);
    return { ...inbox, urgent: urgent.length };
  },

  /** Items older than 90 days are cleared by the server. */
  async feed(filter: InboxFilter, f: { unread?: boolean; q?: string; page?: number; pageSize?: number } = {}): Promise<Inbox> {
    const res = await http.get("/admin/inbox/feed", {
      query: { tab: TAB_CODE[filter], unread: f.unread || undefined, q: f.q?.trim() || undefined, page: f.page ?? 1, pageSize: f.pageSize ?? 50 },
      schema: feedSchema,
    });
    return { ...res, now: Date.now() };
  },

  /**
   * Team activity for the Notifications page. Besides the documented tabs, the feed answers
   * `tab=activity` (every area) and `members | payments | learning | spaces | events` (seen live, Dec 2026).
   */
  async activity(tab: ActivityTab, f: { unread?: boolean; q?: string; page?: number; pageSize?: number; sort?: "newest" | "oldest" } = {}): Promise<Inbox> {
    const res = await http.get("/admin/inbox/feed", {
      query: { tab, unread: f.unread || undefined, q: f.q?.trim() || undefined, sort: f.sort, page: f.page ?? 1, pageSize: f.pageSize ?? 25 },
      schema: feedSchema,
    });
    return { ...res, now: Date.now() };
  },

  /** Mark a whole activity tab read (`activity` = everything on the Notifications screen). */
  readAllActivity: (tab: ActivityTab) => http.post("/admin/inbox/feed/read-all", { body: { tab } }),

  markRead: (id: string) => http.post(`/admin/inbox/feed/${encodeURIComponent(id)}/read`),
  /** The ticked items, 100 per request. */
  async markManyRead(ids: string[]): Promise<void> {
    for (let i = 0; i < ids.length; i += 100) await http.post("/admin/inbox/feed/read", { body: { ids: ids.slice(i, i + 100) } });
  },

  /** On or off for each tab this person has (Moderators get no members, payments, learning or events). */
  preferences: (signal?: AbortSignal) => http.get("/admin/inbox/preferences", { signal, schema: inboxPreferencesSchema }),
  /** Off stops new ones; existing ones stay. */
  updatePreferences: (patch: Partial<InboxPreferences>) => http.put("/admin/inbox/preferences", { body: patch, schema: inboxPreferencesSchema }),
  /** Every tab, or just one. */
  readAll: (filter: InboxFilter = "all") => http.post("/admin/inbox/feed/read-all", { body: { tab: TAB_CODE[filter] } }),

  /** Crisis signals waiting on a person, anonymous posts past 6 h, tickets past 24 h. Empty for Editors. */
  urgent: (): Promise<UrgentItem[]> => http.get("/admin/urgent", { schema: urgentSchema }),

  /** At least 2 characters. Up to 5 per group, only the groups this role can open. */
  search: (q: string): Promise<SearchResults> => http.get("/admin/search", { query: { q: q.trim() }, schema: searchSchema }),
};
