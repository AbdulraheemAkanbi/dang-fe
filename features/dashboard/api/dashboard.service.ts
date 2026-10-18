import { apiRequest, isMockMode } from "@/lib/api-client";
import { memberStore, overviewMock } from "../data/mock";
import type { DashboardMemberFilters, DashboardMemberList, DashboardOverview } from "../types";

const delay = (ms = 400): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const dashboardService = {
  async getOverview(range: { from: string; to: string }): Promise<DashboardOverview> {
    if (!isMockMode) return apiRequest<DashboardOverview>("/dashboard/overview", { query: range });
    await delay();
    return overviewMock;
  },

  async listMembers(filters: DashboardMemberFilters): Promise<DashboardMemberList> {
    if (!isMockMode) return apiRequest<DashboardMemberList>("/members", { query: { ...filters } });
    await delay(250);
    const q = filters.search.trim().toLowerCase();
    const rows = memberStore
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.handle.toLowerCase().includes(q) ||
          m.memberId.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (filters.sort === "engagement") return b.engagement - a.engagement;
        const diff = new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime();
        return filters.sort === "newest" ? diff : -diff;
      });
    const totalPages = Math.max(1, Math.ceil(rows.length / filters.pageSize));
    const page = Math.min(filters.page, totalPages);
    const start = (page - 1) * filters.pageSize;
    return {
      items: rows.slice(start, start + filters.pageSize),
      page,
      pageSize: filters.pageSize,
      totalItems: rows.length,
      totalPages,
    };
  },
};
