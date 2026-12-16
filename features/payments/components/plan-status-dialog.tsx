"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useDeletePlan, usePublishPlan, useSetPlanStatus } from "../hooks/use-payments";
import type { Plan } from "../types";

export type PlanAction = "status" | "publish" | "delete";

/** Confirms closing a plan to new subscriptions (or reopening it), publishing a draft, or deleting one. */
export function PlanStatusDialog({
  plan,
  action = "status",
  onClose,
  onDeleted,
}: {
  plan: Pick<Plan, "id" | "name" | "status"> | null;
  action?: PlanAction;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const setStatus = useSetPlanStatus();
  const publish = usePublishPlan();
  const del = useDeletePlan();
  const toast = useToastStore((s) => s.push);
  const deactivating = plan?.status === "active";
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e) });

  if (action === "publish")
    return (
      <ConfirmDialog
        open={plan !== null}
        tone="primary"
        title={`Publish ${plan?.name}?`}
        description="It opens for new subscriptions straight away. It needs at least one price."
        confirmLabel="Publish plan"
        loading={publish.isPending}
        onCancel={onClose}
        onConfirm={() =>
          plan &&
          publish.mutate(plan.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Plan published", description: `${plan.name} is open for new subscriptions.` });
              onClose();
            },
            onError: fail("Couldn’t publish the plan"),
          })
        }
      />
    );

  if (action === "delete")
    return (
      <ConfirmDialog
        open={plan !== null}
        tone="danger"
        title={`Delete ${plan?.name}?`}
        description="The draft is removed for good. Only drafts nobody has bought can be deleted."
        confirmLabel="Delete draft"
        loading={del.isPending}
        onCancel={onClose}
        onConfirm={() =>
          plan &&
          del.mutate(plan.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Draft deleted", description: plan.name });
              onClose();
              onDeleted?.();
            },
            onError: fail("Couldn’t delete the plan"),
          })
        }
      />
    );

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
            onError: fail("Couldn’t update the plan"),
          }
        );
      }}
    />
  );
}
