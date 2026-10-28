import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { paymentsService } from "../api/payments.service";
import type {
  PlanFilters,
  SubscriberFilters,
  TransactionFilters,
} from "../schemas/filters.schema";
import type {
  CancelTiming,
  ChangeTiming,
  DateRange,
  PlanInput,
  PlanStatus,
} from "../types";

export const paymentKeys = {
  all: ["payments"] as const,
  overview: (range: DateRange) => [...paymentKeys.all, "overview", range] as const,
  transactions: (f: TransactionFilters) =>
    [...paymentKeys.all, "transactions", f] as const,
  transaction: (id: string) => [...paymentKeys.all, "transaction", id] as const,
  planStats: () => [...paymentKeys.all, "plan-stats"] as const,
  plans: (f: PlanFilters) => [...paymentKeys.all, "plans", f] as const,
  activePlans: () => [...paymentKeys.all, "plans", "active"] as const,
  plan: (id: string) => [...paymentKeys.all, "plan", id] as const,
  subscriberStats: () => [...paymentKeys.all, "subscriber-stats"] as const,
  subscriptions: (f: SubscriberFilters) =>
    [...paymentKeys.all, "subscriptions", f] as const,
  subscription: (id: string) => [...paymentKeys.all, "subscription", id] as const,
};

export function useRevenueOverview(range: DateRange) {
  return useQuery({
    queryKey: paymentKeys.overview(range),
    queryFn: () => paymentsService.getOverview(range),
    placeholderData: keepPreviousData,
  });
}

export function useTransactions(f: TransactionFilters) {
  return useQuery({
    queryKey: paymentKeys.transactions(f),
    queryFn: () => paymentsService.listTransactions(f),
    placeholderData: keepPreviousData,
  });
}

export function useTransaction(id: string | null) {
  return useQuery({
    queryKey: paymentKeys.transaction(id ?? ""),
    queryFn: () => paymentsService.getTransaction(id ?? ""),
    enabled: id !== null,
  });
}

export function usePlanStats() {
  return useQuery({
    queryKey: paymentKeys.planStats(),
    queryFn: () => paymentsService.getPlanStats(),
  });
}

export function usePlans(f: PlanFilters) {
  return useQuery({
    queryKey: paymentKeys.plans(f),
    queryFn: () => paymentsService.listPlans(f),
    placeholderData: keepPreviousData,
  });
}

export function useActivePlans(enabled = true) {
  return useQuery({
    queryKey: paymentKeys.activePlans(),
    queryFn: () => paymentsService.listActivePlans(),
    enabled,
  });
}

export function usePlan(id: string) {
  return useQuery({
    queryKey: paymentKeys.plan(id),
    queryFn: () => paymentsService.getPlan(id),
  });
}

export function useSubscriberStats() {
  return useQuery({
    queryKey: paymentKeys.subscriberStats(),
    queryFn: () => paymentsService.getSubscriberStats(),
  });
}

export function useSubscriptions(f: SubscriberFilters) {
  return useQuery({
    queryKey: paymentKeys.subscriptions(f),
    queryFn: () => paymentsService.listSubscriptions(f),
    placeholderData: keepPreviousData,
  });
}

export function useSubscription(id: string) {
  return useQuery({
    queryKey: paymentKeys.subscription(id),
    queryFn: () => paymentsService.getSubscription(id),
  });
}

function usePaymentsMutation<TVars, TResult>(
  mutationFn: (vars: TVars) => Promise<TResult>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
  });
}

export const useCreatePlan = () =>
  usePaymentsMutation((input: PlanInput) => paymentsService.createPlan(input));

export const useUpdatePlan = (id: string) =>
  usePaymentsMutation((input: PlanInput) => paymentsService.updatePlan(id, input));

export const useSetPlanStatus = () =>
  usePaymentsMutation(
    (vars: { id: string; status: Exclude<PlanStatus, "draft"> }) =>
      paymentsService.setPlanStatus(vars.id, vars.status)
  );

export const useCancelSubscription = (id: string) =>
  usePaymentsMutation((timing: CancelTiming) =>
    paymentsService.cancelSubscription(id, timing)
  );

export const useChangeSubscriptionPlan = (id: string) =>
  usePaymentsMutation((vars: { planId: string; timing: ChangeTiming }) =>
    paymentsService.changeSubscriptionPlan(id, vars.planId, vars.timing)
  );
