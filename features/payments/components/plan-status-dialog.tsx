"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToastStore } from "@/stores/toast-store";
import { useSetPlanStatus } from "../hooks/use-payments";
import type { Plan } from "../types";

/** Confirms closing a plan to new subscriptions (or reopening it). */
export function PlanStatusDialog({
  plan,
  onClose,
}: {
  plan: Pick<Plan, "id" | "name" | "status"> | null;
  onClose: () => void;
}) {
  const setStatus = useSetPlanStatus();
  const toast = useToastStore((s) => s.push);
  const deactivating = plan?.status === "active";

  return (
    <ConfirmDialog
      open={plan !== null}
      tone={deactivating ? "danger" : "primary"}
      title={deactivating ? `Deactivate ${plan?.name}?` : `Activate ${plan?.name}?`}
      description={
        deactivating
          ? "New members won’t be able to subscribe. Existing subscribers are never cancelled automatically and keep renewing at their current price."
          : "The plan will be available for new subscriptions on the pricing page."
      }
      confirmLabel={deactivating ? "Deactivate plan" : "Activate plan"}
      loading={setStatus.isPending}
      onCancel={onClose}
      onConfirm={() => {
        if (!plan) return;
        setStatus.mutate(
          { id: plan.id, status: deactivating ? "inactive" : "active" },
          {
            onSuccess: () => {
              toast({ tone: "success", title: deactivating ? "Plan deactivated" : "Plan activated" });
              onClose();
            },
            onError: () => toast({ tone: "error", title: "Couldn’t update the plan", description: "Please try again." }),
          }
        );
      }}
    />
  );
}
