import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paymentsService } from "@/services/payments.service";
import type { PlanFilters, SubscriberFilters, TransactionFilters } from "../schemas/filters.schema";
import type { BillingInterval, CancelTiming, DateRange, PayCurrency, Plan, PlanInput } from "../types";

export const paymentKeys = {
  all: ["payments"] as const,
  overview: (range: DateRange, currency: PayCurrency) => [...paymentKeys.all, "overview", range, currency] as const,
  transactions: (f: TransactionFilters) => [...paymentKeys.all, "transactions", f] as const,
  transaction: (id: string) => [...paymentKeys.all, "transaction", id] as const,
  planStats: () => [...paymentKeys.all, "plan-stats"] as const,
  plans: (f: PlanFilters) => [...paymentKeys.all, "plans", f] as const,
  activePlans: () => [...paymentKeys.all, "plans", "active"] as const,
  plan: (id: string) => [...paymentKeys.all, "plan", id] as const,
  subscriberStats: () => [...paymentKeys.all, "subscriber-stats"] as const,
  subscriptions: (f: SubscriberFilters) => [...paymentKeys.all, "subscriptions", f] as const,
  subscription: (id: string) => [...paymentKeys.all, "subscription", id] as const,
};

export const useRevenueOverview = (range: DateRange, currency: PayCurrency) =>
  useQuery({ queryKey: paymentKeys.overview(range, currency), queryFn: () => paymentsService.getOverview(range, currency), placeholderData: keepPreviousData });

export const useTransactions = (f: TransactionFilters) =>
  useQuery({ queryKey: paymentKeys.transactions(f), queryFn: () => paymentsService.listTransactions(f), placeholderData: keepPreviousData });

export const useTransaction = (id: string | null) =>
  useQuery({ queryKey: paymentKeys.transaction(id ?? ""), queryFn: () => paymentsService.getTransaction(id ?? ""), enabled: id !== null });

export const usePlanStats = () => useQuery({ queryKey: paymentKeys.planStats(), queryFn: () => paymentsService.getPlanStats() });

export const usePlans = (f: PlanFilters) => useQuery({ queryKey: paymentKeys.plans(f), queryFn: () => paymentsService.listPlans(f), placeholderData: keepPreviousData });

export const useActivePlans = (enabled = true) => useQuery({ queryKey: paymentKeys.activePlans(), queryFn: () => paymentsService.listActivePlans(), enabled });

export const usePlan = (id: string) => useQuery({ queryKey: paymentKeys.plan(id), queryFn: () => paymentsService.getPlan(id) });

export const useSubscriberStats = () => useQuery({ queryKey: paymentKeys.subscriberStats(), queryFn: () => paymentsService.getSubscriberStats() });

export const useSubscriptions = (f: SubscriberFilters) =>
  useQuery({ queryKey: paymentKeys.subscriptions(f), queryFn: () => paymentsService.listSubscriptions(f), placeholderData: keepPreviousData });

export const useSubscription = (id: string) => useQuery({ queryKey: paymentKeys.subscription(id), queryFn: () => paymentsService.getSubscription(id) });

function usePaymentsMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      // Plan and subscription changes show on member profiles and the dashboard too.
      void queryClient.invalidateQueries({ queryKey: ["members"] });
    },
  });
}

export const useCreatePlan = () => usePaymentsMutation((input: PlanInput) => paymentsService.createPlan(input));
export const useUpdatePlan = (plan: Plan | undefined) =>
  usePaymentsMutation((input: PlanInput) => {
    if (!plan) throw new Error("No plan to update.");
    return paymentsService.updatePlan(plan, input);
  });
export const useSetPlanStatus = () =>
  usePaymentsMutation((vars: { id: string; status: "active" | "inactive" }) => paymentsService.setPlanStatus(vars.id, vars.status));
export const usePublishPlan = () => usePaymentsMutation((id: string) => paymentsService.publishPlan(id));
export const useDeletePlan = () => usePaymentsMutation((id: string) => paymentsService.deletePlan(id));

export const useCancelSubscription = (id: string) => usePaymentsMutation((when: CancelTiming) => paymentsService.cancelSubscription(id, when));
export const useWithdrawCancel = (id: string) => usePaymentsMutation(() => paymentsService.withdrawCancel(id));
export const useChangeSubscriptionPlan = (id: string) =>
  usePaymentsMutation((vars: { planId: string; cycle?: BillingInterval }) => paymentsService.changeSubscriptionPlan(id, vars.planId, vars.cycle));

export const useRefund = (id: string) => usePaymentsMutation((v: { amount?: number; reason: string }) => paymentsService.refund(id, v));
export const useResolveRefund = (id: string) =>
  usePaymentsMutation((v: { refundId: string; outcome: "SENT" | "NOT_SENT" }) => paymentsService.resolveRefund(id, v.refundId, v.outcome));
