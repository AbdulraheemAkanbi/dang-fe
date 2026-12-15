import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { dashboardService, type Range } from "@/services/dashboard.service";
import type { DashboardMemberFilters } from "../types";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  kpis: (r: Range) => [...dashboardKeys.all, "kpis", r.from, r.to] as const,
  attention: () => [...dashboardKeys.all, "attention"] as const,
  growth: (year: number) => [...dashboardKeys.all, "growth", year] as const,
  calendar: (month: string) => [...dashboardKeys.all, "calendar", month] as const,
  activity: () => [...dashboardKeys.all, "activity"] as const,
  topSpaces: (r: Range) => [...dashboardKeys.all, "top-spaces", r.from, r.to] as const,
  members: (filters: DashboardMemberFilters) => [...dashboardKeys.all, "members", filters] as const,
};

export function useDashboardKpis(range: Range) {
  return useQuery({ queryKey: dashboardKeys.kpis(range), queryFn: () => dashboardService.kpis(range), placeholderData: keepPreviousData });
}

export function useNeedsAttention() {
  return useQuery({ queryKey: dashboardKeys.attention(), queryFn: dashboardService.needsAttention, refetchInterval: 60_000 });
}

export function useGrowth(year: number) {
  return useQuery({ queryKey: dashboardKeys.growth(year), queryFn: () => dashboardService.growth(year) });
}

/** `month` is `YYYY-MM`. */
export function useDashboardCalendar(month: string) {
  return useQuery({ queryKey: dashboardKeys.calendar(month), queryFn: () => dashboardService.calendar(month), placeholderData: keepPreviousData });
}

export function useRecentActivity() {
  return useQuery({ queryKey: dashboardKeys.activity(), queryFn: dashboardService.activity });
}

export function useTopSpaces(range: Range) {
  return useQuery({ queryKey: dashboardKeys.topSpaces(range), queryFn: () => dashboardService.topSpaces(range), placeholderData: keepPreviousData });
}

export function useDashboardMembers(filters: DashboardMemberFilters) {
  return useQuery({
    queryKey: dashboardKeys.members(filters),
    queryFn: () => dashboardService.listMembers(filters),
    placeholderData: keepPreviousData,
  });
}
