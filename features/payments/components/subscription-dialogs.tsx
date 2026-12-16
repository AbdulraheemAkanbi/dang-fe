"use client";

import { ArrowLeftRight, CircleX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { PROVIDER_LABEL } from "../labels";
import {
  useActivePlans,
  useCancelSubscription,
  useChangeSubscriptionPlan,
} from "../hooks/use-payments";
import type { BillingInterval, CancelTiming, Plan, Subscription } from "../types";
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
                title: timing === "now" ? "Subscription cancelled" : "Cancellation scheduled",
                description:
                  timing === "now"
                    ? `${sub.customer.name}’s paid access has ended.`
                    : `${firstName(sub.customer.name)} keeps access until ${endDate}.`,
              });
              onClose();
            },
            onError: (err) => toast({ tone: "error", title: "Couldn’t cancel the subscription", description: errorMessage(err) }),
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
            value="now"
            checked={timing === "now"}
            onChange={setTiming}
            title="Immediately"
            detail={`Paid-tier access ends now. This does not issue a refund — start one separately if needed.${sub.provider === "stripe" ? " Stripe cancels it too." : ""}`}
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

/** A plan's price for a cycle, in the subscription's currency when it has one. */
function priceOf(p: Plan, cycle: BillingInterval, currency: Subscription["currency"]) {
  const match = p.prices.find((x) => x.cycle === cycle && x.currency === currency) ?? p.prices.find((x) => x.cycle === cycle);
  return match;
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
  const [planId, setPlanId] = useState("");
  const [cycle, setCycle] = useState<BillingInterval>(sub.interval);
  const options = (plans ?? []).filter((p) => priceOf(p, cycle, sub.currency) && (p.id !== sub.planId || cycle !== sub.interval));
  const change = useChangeSubscriptionPlan(sub.id);
  const toast = useToastStore((s) => s.push);
  const target = (plans ?? []).find((p) => p.id === planId);
  const targetPrice = target ? priceOf(target, cycle, sub.currency) : undefined;
  const renewal = sub.nextRenewalAt ?? sub.periodEnd;
  const stripe = sub.provider === "stripe";
  const switching = cycle !== sub.interval;
  const label = (c: BillingInterval) => (c === "monthly" ? "month" : "year");

  return (
    <Dialog open={open} onClose={onClose} label="Change plan" placement="center" dismissible={!change.isPending} className="w-full max-w-[640px]">
      <form
        className="p-6 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (!target) return;
          change.mutate(
            { planId: target.id, cycle: switching ? cycle : undefined },
            {
              onSuccess: (r) => {
                const adj = r.adjustment;
                toast({
                  tone: "success",
                  title: r.pending ? "Plan change sent to Stripe" : "Plan changed",
                  description: r.pending
                    ? `${target.name} applies when Stripe confirms it.`
                    : adj
                      ? `${sub.customer.name} is now on ${target.name}. ${adj > 0 ? `${formatAmount(adj, r.currency ?? sub.currency)} is added to` : `A ${formatAmount(-adj, r.currency ?? sub.currency)} credit comes off`} the next renewal.`
                      : `${sub.customer.name} is now on ${target.name}.`,
                });
                onClose();
              },
              onError: (err) => toast({ tone: "error", title: "Couldn’t change the plan", description: errorMessage(err) }),
            }
          );
        }}
      >
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-500">
          <ArrowLeftRight className="size-6" aria-hidden />
        </span>
        <h2 className="mt-5 font-heading text-[22px] font-medium">Change {firstName(sub.customer.name)}’s plan</h2>
        <p className="mt-1.5 text-sm leading-6 text-ink-muted">
          Currently on {sub.planName} • {formatAmount(sub.amount, sub.currency)} / {per(sub)} • {PROVIDER_LABEL[sub.provider]}.
        </p>
        <fieldset className="mt-5 space-y-3">
          <legend className="mb-2 text-[13px] font-medium text-ink">Billing</legend>
          <RadioCard
            name="change-cycle"
            value={sub.interval}
            checked={cycle === sub.interval}
            onChange={setCycle}
            title={`Keep paying ${sub.interval === "monthly" ? "monthly" : "yearly"}`}
            detail={stripe ? "Stripe switches the price and prorates the difference." : `New access applies now; the price difference for the rest of this period is added to the ${formatDate(renewal)} renewal (or credited when moving down).`}
          />
          <RadioCard
            name="change-cycle"
            value={sub.interval === "monthly" ? "annual" : "monthly"}
            checked={switching}
            onChange={setCycle}
            title={`Switch to ${sub.interval === "monthly" ? "yearly" : "monthly"}`}
            detail={stripe ? "The billing period restarts today and Stripe invoices now." : `The new cycle starts at the next renewal • ${formatDate(renewal)}.`}
          />
        </fieldset>
        <label className="mt-5 block text-[13px] font-medium text-ink">
          New plan
          <Select
            className="mt-2"
            value={options.some((p) => p.id === planId) ? planId : ""}
            onChange={(e) => setPlanId(e.target.value)}
            placeholder={plans ? (options.length ? "Choose a plan" : "No other plan has this billing") : "Loading plans…"}
            options={options.map((p) => {
              const price = priceOf(p, cycle, sub.currency)!;
              return { value: p.id, label: `${p.name}${p.id === sub.planId ? " (same plan)" : ""} — ${formatAmount(price.amount, price.currency)} / ${label(cycle)}` };
            })}
          />
        </label>
        {target && targetPrice && (
          <p className="mt-3 text-xs text-ink-muted">
            Renews on {target.name} at {formatAmount(targetPrice.amount, targetPrice.currency)} / {label(cycle)}.
            {stripe && " Access and price update once Stripe confirms."}
          </p>
        )}
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="lg" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button type="submit" size="lg" loading={change.isPending} disabled={!target || !options.some((p) => p.id === planId)}>
            Change plan
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
