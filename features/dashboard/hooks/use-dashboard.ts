import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { dashboardService } from "../api/dashboard.service";
import type { DashboardMemberFilters } from "../types";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (from: string, to: string) => [...dashboardKeys.all, "overview", from, to] as const,
  members: (filters: DashboardMemberFilters) => [...dashboardKeys.all, "members", filters] as const,
};

export function useDashboardOverview(range: { from: string; to: string }) {
  return useQuery({
    queryKey: dashboardKeys.overview(range.from, range.to),
    queryFn: () => dashboardService.getOverview(range),
    placeholderData: keepPreviousData,
  });
}

export function useDashboardMembers(filters: DashboardMemberFilters) {
  return useQuery({
    queryKey: dashboardKeys.members(filters),
    queryFn: () => dashboardService.listMembers(filters),
    placeholderData: keepPreviousData,
  });
}
