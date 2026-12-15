import type { DashboardMemberFilters, DashboardMemberList } from "@/features/dashboard/types";
import { http } from "./core/http-client";
import {
  activitySchema,
  attentionSchema,
  calendarSchema,
  growthSchema,
  kpisSchema,
  memberListSchema,
  startingSoonSchema,
  topSpacesSchema,
} from "./contracts/dashboard.contract";

/** `/admin/dashboard/*`, plus `/admin/members` for the dashboard's members table. */

const BASE = "/admin/dashboard";
export type Range = { from: string; to: string };

const MEMBER_SORT: Record<DashboardMemberFilters["sort"], string> = { newest: "joined_desc", oldest: "joined_asc", engagement: "engagement" };

export const dashboardService = {
  /** Total, new and active members, engagement and revenue vs the previous equal period (≤ 366 days). */
  kpis: (range: Range) => http.get(`${BASE}/kpis`, { query: { ...range, currency: "NGN" }, schema: kpisSchema }),
  /** Expiring subscriptions and failed payments only come back for Admins and up. */
  needsAttention: () => http.get(`${BASE}/needs-attention`, { schema: attentionSchema }),
  /** Per month of one calendar year (UTC). */
  growth: (year: number) => http.get(`${BASE}/growth`, { query: { year, currency: "NGN" }, schema: growthSchema }),
  /** Published events in a month, `YYYY-MM`. */
  calendar: (month: string) => http.get(`${BASE}/calendar`, { query: { month }, schema: calendarSchema }),
  startingSoon: () => http.get(`${BASE}/starting-soon`, { schema: startingSoonSchema }),
  /** Last 7 days; members are counted, never named. */
  activity: () => http.get(`${BASE}/activity`, { schema: activitySchema }),
  topSpaces: (range: Range) => http.get(`${BASE}/top-spaces`, { query: range, schema: topSpacesSchema }),

  listMembers: (f: DashboardMemberFilters): Promise<DashboardMemberList> =>
    http.get("/admin/members", {
      query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, sort: MEMBER_SORT[f.sort] },
      schema: memberListSchema,
    }),
};
