"use client";

import { ArrowLeftRight, CircleX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { PROVIDER_LABEL } from "../data/mock";
import {
  useActivePlans,
  useCancelSubscription,
  useChangeSubscriptionPlan,
} from "../hooks/use-payments";
import type { CancelTiming, ChangeTiming, Subscription } from "../types";
import { formatAmount, formatDate, formatDayMonth } from "./shared";

function RadioCard<T extends string>({
  name,
  value,
  checked,
  onChange,
  title,
  detail,
}: {
  name: string;
  value: T;
  checked: boolean;
  onChange: (value: T) => void;
  title: ReactNode;
  detail: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
        checked ? "border-brand-500 bg-brand-50/30" : "border-line hover:border-brand-200"
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="mt-0.5 size-[18px] shrink-0 accent-brand-500"
      />
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-xs leading-5 text-ink-muted">{detail}</span>
      </span>
    </label>
  );
}

const firstName = (name: string) => name.split(" ")[0] ?? name;
const per = (s: Subscription) => (s.interval === "monthly" ? "month" : "year");

export function CancelSubscriptionDialog({
  sub,
  open,
  onClose,
}: {
  sub: Subscription;
  open: boolean;
  onClose: () => void;
}) {
  const [timing, setTiming] = useState<CancelTiming>("period_end");
  const cancel = useCancelSubscription(sub.id);
  const toast = useToastStore((s) => s.push);
  const endDate = formatDate(sub.periodEnd);

  return (
    <Dialog open={open} onClose={onClose} label="Cancel subscription" placement="center" dismissible={!cancel.isPending} className="w-full max-w-[640px]">
      <form
        className="p-6 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          cancel.mutate(timing, {
            onSuccess: () => {
              toast({
                tone: "success",
                title: timing === "immediately" ? "Subscription cancelled" : "Cancellation scheduled",
                description:
                  timing === "immediately"
                    ? `${sub.customer.name}’s paid access has ended.`
                    : `${firstName(sub.customer.name)} keeps access until ${endDate}.`,
              });
              onClose();
            },
            onError: () => toast({ tone: "error", title: "Couldn’t cancel the subscription", description: "Please try again." }),
          });
        }}
      >
        <span className="flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger">
          <CircleX className="size-7" aria-hidden />
        </span>
        <h2 className="mt-5 font-heading text-[22px] font-medium">
          Cancel {firstName(sub.customer.name)}’s subscription?
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-ink-muted">
          {sub.planName} • {formatAmount(sub.amount, sub.currency)} / {per(sub)} • {PROVIDER_LABEL[sub.provider]}. Choose
          when the cancellation takes effect.
        </p>
        <fieldset className="mt-5 space-y-3">
          <legend className="sr-only">When should the cancellation take effect?</legend>
          <RadioCard
            name="cancel-timing"
            value="period_end"
            checked={timing === "period_end"}
            onChange={setTiming}
            title={`At the end of the current period • ${endDate}`}
            detail={`Member keeps ${sub.planName} access until ${formatDayMonth(sub.periodEnd)}. No further renewals.`}
          />
          <RadioCard
            name="cancel-timing"
            value="immediately"
            checked={timing === "immediately"}
            onChange={setTiming}
            title="Immediately"
            detail="Paid-tier access ends now. This does not issue a refund — start one separately if needed."
          />
        </fieldset>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="lg" onClick={onClose} disabled={cancel.isPending}>
            Keep subscription
          </Button>
          <Button type="submit" variant="danger" size="lg" loading={cancel.isPending}>
            Cancel subscription
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ChangePlanDialog({
  sub,
  open,
  onClose,
}: {
  sub: Subscription;
  open: boolean;
  onClose: () => void;
}) {
  const { data: plans } = useActivePlans(open);
  const options = (plans ?? []).filter((p) => p.id !== sub.planId);
  const [planId, setPlanId] = useState("");
  const [timing, setTiming] = useState<ChangeTiming>("next_renewal");
  const change = useChangeSubscriptionPlan(sub.id);
  const toast = useToastStore((s) => s.push);
  const target = options.find((p) => p.id === planId);
  const renewal = sub.nextRenewalAt ?? sub.periodEnd;
  const targetPrice = target
    ? `${formatAmount(target.monthlyPrice ?? target.annualPrice ?? 0, target.currency)} / ${target.monthlyPrice !== undefined ? "month" : "year"}`
    : "";

  return (
    <Dialog open={open} onClose={onClose} label="Change plan" placement="center" dismissible={!change.isPending} className="w-full max-w-[640px]">
      <form
        className="p-6 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (!target) return;
          change.mutate(
            { planId: target.id, timing },
            {
              onSuccess: () => {
                toast({
                  tone: "success",
                  title: timing === "now" ? "Plan changed" : "Plan change scheduled",
                  description:
                    timing === "now"
                      ? `${sub.customer.name} is now on ${target.name}.`
                      : `${target.name} starts on ${formatDate(renewal)}.`,
                });
                onClose();
              },
              onError: () => toast({ tone: "error", title: "Couldn’t change the plan", description: "Please try again." }),
            }
          );
        }}
      >
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-500">
          <ArrowLeftRight className="size-6" aria-hidden />
        </span>
        <h2 className="mt-5 font-heading text-[22px] font-medium">Change {firstName(sub.customer.name)}’s plan</h2>
        <p className="mt-1.5 text-sm leading-6 text-ink-muted">
          Currently on {sub.planName} • {formatAmount(sub.amount, sub.currency)} / {per(sub)}.
        </p>
        <label className="mt-5 block text-[13px] font-medium text-ink">
          New plan
          <Select
            className="mt-2"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            placeholder={plans ? "Choose a plan" : "Loading plans…"}
            options={options.map((p) => ({
              value: p.id,
              label: `${p.name} — ${formatAmount(p.monthlyPrice ?? p.annualPrice ?? 0, p.currency)} / ${p.monthlyPrice !== undefined ? "mo" : "yr"}`,
            }))}
          />
        </label>
        <fieldset className="mt-5 space-y-3">
          <legend className="mb-2 text-[13px] font-medium text-ink">When should it change?</legend>
          <RadioCard
            name="change-timing"
            value="next_renewal"
            checked={timing === "next_renewal"}
            onChange={setTiming}
            title={`At the next renewal • ${formatDate(renewal)}`}
            detail={`Keeps ${sub.planName} until then${target ? `, then renews on ${target.name} at ${targetPrice}` : ""}.`}
          />
          <RadioCard
            name="change-timing"
            value="now"
            checked={timing === "now"}
            onChange={setTiming}
            title="Now"
            detail="Switches access today and starts a new billing period. No automatic proration or refund."
          />
        </fieldset>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="lg" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button type="submit" size="lg" loading={change.isPending} disabled={!target}>
            Change plan
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
