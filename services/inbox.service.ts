import type { Inbox, InboxFilter, SearchResults, UrgentItem } from "@/features/account/types";
import { http } from "./core/http-client";
import { feedSchema, inboxSummarySchema, searchSchema, TAB_CODE, urgentSchema } from "./contracts/inbox.contract";

/** `/admin/inbox*`, `/admin/urgent` and `/admin/search`: the avatar menu's Inbox and Urgent, and the topbar search. */
export const inboxService = {
  /** Unread Inbox items and open Urgent items, for the badges. */
  async summary(): Promise<{ unread: number; urgent: number; assigned: number }> {
    const [inbox, urgent] = await Promise.all([http.get("/admin/inbox", { schema: inboxSummarySchema }), inboxService.urgent()]);
    return { ...inbox, urgent: urgent.length };
  },

  /** Items older than 90 days are cleared by the server. */
  async feed(filter: InboxFilter, f: { unread?: boolean; q?: string; pageSize?: number } = {}): Promise<Inbox> {
    const res = await http.get("/admin/inbox/feed", {
      query: { tab: TAB_CODE[filter], unread: f.unread || undefined, q: f.q?.trim() || undefined, page: 1, pageSize: f.pageSize ?? 50 },
      schema: feedSchema,
    });
    return { ...res, now: Date.now() };
  },

  markRead: (id: string) => http.post(`/admin/inbox/feed/${encodeURIComponent(id)}/read`),
  /** Every tab, or just one. */
  readAll: (filter: InboxFilter = "all") => http.post("/admin/inbox/feed/read-all", { body: { tab: TAB_CODE[filter] } }),

  /** Crisis signals waiting on a person, anonymous posts past 6 h, tickets past 24 h. Empty for Editors. */
  urgent: (): Promise<UrgentItem[]> => http.get("/admin/urgent", { schema: urgentSchema }),

  /** At least 2 characters. Up to 5 per group, only the groups this role can open. */
  search: (q: string): Promise<SearchResults> => http.get("/admin/search", { query: { q: q.trim() }, schema: searchSchema }),
};
