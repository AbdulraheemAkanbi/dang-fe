"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageIcon, Lock, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { ApiError, errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useCreatePlan, usePlan, useUpdatePlan } from "../hooks/use-payments";
import { ACCESS_RULES, TIER_LABEL } from "../labels";
import {
  parsePrice,
  planFormSchema,
  type PlanFormValues,
} from "../schemas/plan-form.schema";
import { PAY_CURRENCIES, type PayCurrency, type Plan, type PlanInput } from "../types";
import { BackLink, CURRENCY_SYMBOL, formatAmount } from "./shared";

/** "DANG Leader" → "DANG_LEADER" (the API's plan code; set once, on create). */
const planCode = (name: string) =>
  name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

const DESCRIPTION_MAX = 160;
const ICON_MAX_BYTES = 1_000_000;

const EMPTY: PlanFormValues = {
  name: "",
  description: "",
  tier: "baby",
  showOnPricingPage: true,
  isRecommended: false,
  currency: "NGN",
  monthlyPrice: "",
  annualPrice: "",
  access: ["community"],
  benefits: [{ value: "" }],
};

function toValues(plan: Plan): PlanFormValues {
  return {
    name: plan.name,
    description: plan.description,
    iconUrl: plan.iconUrl,
    iconName: plan.iconUrl ? "Current icon" : undefined,
    tier: plan.tier,
    showOnPricingPage: plan.showOnPricingPage,
    isRecommended: plan.isRecommended,
    currency: plan.currency,
    monthlyPrice: plan.monthlyPrice?.toString() ?? "",
    annualPrice: plan.annualPrice?.toString() ?? "",
    access: plan.access,
    benefits: plan.benefits.length ? plan.benefits.map((value) => ({ value })) : [{ value: "" }],
  };
}

function toInput(v: PlanFormValues, status: PlanInput["status"]): PlanInput {
  return {
    name: v.name.trim(),
    description: v.description.trim(),
    iconUrl: v.iconUrl,
    tier: v.tier,
    currency: v.currency,
    monthlyPrice: parsePrice(v.monthlyPrice),
    annualPrice: parsePrice(v.annualPrice),
    access: v.access,
    benefits: v.benefits.map((b) => b.value.trim()).filter(Boolean),
    showOnPricingPage: v.showOnPricingPage,
    isRecommended: v.isRecommended,
    code: planCode(v.name),
    status,
  };
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-6 p-5 sm:p-6">
      <h2 className="text-[15px] font-medium text-ink">{title}</h2>
      <p className="mt-0.5 text-xs text-ink-muted">{description}</p>
      <div className="mt-5 space-y-5">{children}</div>
    </Card>
  );
}

/** Strip the `invalid` prop before spreading onto native inputs. */
const native = ({ invalid, ...rest }: { id: string; invalid: boolean; "aria-describedby"?: string }) => ({
  ...rest,
  "aria-invalid": invalid || undefined,
});

function PriceInput({
  currency,
  invalid,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { currency: PayCurrency; invalid: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-subtle">
        {CURRENCY_SYMBOL[currency]}
      </span>
      <Input inputMode="decimal" invalid={invalid} className="h-11 pl-7" {...rest} />
    </div>
  );
}

function firstError(errors: FieldErrors<PlanFormValues>): string | undefined {
  return (
    errors.name?.message ??
    errors.description?.message ??
    errors.monthlyPrice?.message ??
    errors.annualPrice?.message ??
    errors.access?.message
  );
}

export function PlanForm({ plan }: { plan?: Plan }) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const create = useCreatePlan();
  const update = useUpdatePlan(plan);
  const iconInput = useRef<HTMLInputElement>(null);
  const [iconError, setIconError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [submitting, setSubmitting] = useState<PlanInput["status"] | null>(null);
  const isEdit = plan !== undefined;
  const backHref = isEdit ? `/payments/plans/${plan.id}` : "/payments/plans";

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    defaultValues: plan ? toValues(plan) : EMPTY,
  });
  const benefits = useFieldArray({ control, name: "benefits" });
  const v = useWatch({ control });

  const currency = v.currency ?? "NGN";
  const monthly = parsePrice(v.monthlyPrice ?? "");
  const annual = parsePrice(v.annualPrice ?? "");
  const identifier = plan ? plan.identifier || "Set by the server" : planCode(v.name ?? "") || "Generated from the name";
  const listedBenefits = (v.benefits ?? []).filter((b) => b?.value?.trim()).length;
  const savings =
    monthly && annual ? Math.round((1 - annual / (monthly * 12)) * 100) : undefined;

  const submit = (status: PlanInput["status"]) =>
    handleSubmit(
      (values) => {
        setSubmitting(status);
        const input = toInput(values, status);
        const options = {
          onSuccess: (saved: { id: string; name: string }) => {
            toast({
              tone: "success",
              title: isEdit ? "Plan updated" : status === "active" ? "Plan published" : "Draft saved",
              description:
                status === "active" && !isEdit ? `${saved.name} is open for new subscriptions.` : undefined,
            });
            router.push(`/payments/plans/${saved.id}`);
          },
          onError: (err: unknown) => {
            setSubmitting(null);
            if (err instanceof ApiError && err.status === 409) {
              setError("name", { message: err.message });
              return;
            }
            toast({ tone: "error", title: "Couldn’t save the plan", description: errorMessage(err) });
          },
        };
        if (isEdit) update.mutate(input, options);
        else create.mutate(input, options);
      },
      (errs) =>
        toast({ tone: "error", title: "Check the highlighted fields", description: firstError(errs) })
    )();

  const pickIcon = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/svg+xml"].includes(file.type)) {
      setIconError("Use a PNG or SVG file.");
      return;
    }
    if (file.size > ICON_MAX_BYTES) {
      setIconError("Keep the icon under 1 MB.");
      return;
    }
    setIconError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setValue("iconUrl", String(reader.result), { shouldDirty: true });
      setValue("iconName", file.name, { shouldDirty: true });
    };
    reader.readAsDataURL(file);
  };

  const cancel = () => (isDirty ? setConfirmLeave(true) : router.push(backHref));
  const busy = create.isPending || update.isPending || submitting !== null;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const priceSummary = [
    monthly !== undefined && `${formatAmount(monthly, currency, false)}/mo`,
    annual !== undefined && `${formatAmount(annual, currency, false)}/yr`,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="space-y-5">
      <BackLink href={backHref}>{isEdit ? `Back to ${plan.name}` : "Back to Plans & Pricing"}</BackLink>
      <div>
        <h1 className="font-heading text-[26px] font-medium">
          {isEdit ? "Edit membership plan" : "Create membership plan"}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {isEdit
            ? "Price changes apply to new subscribers. Existing subscribers renew at their current price."
            : "Set up the plan members will see before they subscribe."}
        </p>
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          // Enter in a field publishes (or saves an existing plan).
          void submit("active");
        }}
        className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]"
      >
        <div className="min-w-0 space-y-5">
          <Section id="plan-basics" title="Basic information" description="What members see when they compare plans">
            <FormField label="Plan name" required error={errors.name?.message}>
              {(field) => <Input {...field} placeholder="e.g. DANG Leader" className="h-11" {...register("name")} />}
            </FormField>
            <FormField
              label="Short description"
              required
              error={errors.description?.message}
              hint={`${(v.description ?? "").length} / ${DESCRIPTION_MAX} characters`}
            >
              {(field) => (
                <Textarea
                  {...field}
                  rows={3}
                  maxLength={DESCRIPTION_MAX}
                  placeholder="What’s included and how it’s billed"
                  className="py-2.5"
                  {...register("description")}
                />
              )}
            </FormField>
            {errors.description && (
              <p className="-mt-3 text-xs text-ink-subtle">
                {(v.description ?? "").length} / {DESCRIPTION_MAX} characters
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-line p-4">
              {v.iconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.iconUrl} alt="" className="size-10 rounded-lg object-cover" />
              ) : (
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                  <ImageIcon className="size-5" aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">
                  {v.iconName ?? "Upload plan icon"}{" "}
                  {!v.iconName && <span className="font-normal text-ink-subtle">(optional)</span>}
                </p>
                <p className={cn("text-xs", iconError ? "text-danger" : "text-ink-muted")}>
                  {iconError ?? "PNG or SVG • 256×256 • shown on member pricing page"}
                </p>
              </div>
              {v.iconUrl && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setValue("iconUrl", undefined, { shouldDirty: true });
                    setValue("iconName", undefined, { shouldDirty: true });
                  }}
                >
                  Remove
                </Button>
              )}
              <Button variant="outline" onClick={() => iconInput.current?.click()}>
                Browse files
              </Button>
              <input
                ref={iconInput}
                type="file"
                accept="image/png,image/svg+xml"
                className="sr-only"
                tabIndex={-1}
                aria-label="Upload plan icon"
                onChange={(e) => {
                  pickIcon(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>

            <FormField
              label="Plan code"
              hint={
                isEdit
                  ? "Set when the plan was created. It can’t be changed."
                  : "Generated from the name. It can’t be edited after the plan is created."
              }
            >
              {(field) => (
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
                  <input
                    {...native(field)}
                    readOnly
                    value={identifier}
                    className="h-11 w-full rounded-lg border border-line bg-surface-page pl-9 pr-3 font-mono text-[13px] text-ink-muted"
                  />
                </div>
              )}
            </FormField>
          </Section>

          <Section
            id="plan-pricing"
            title="Pricing & billing"
            description="Set monthly and annual prices for this membership plan. Members can choose either option when subscribing."
          >
            <div className="grid gap-4 sm:grid-cols-[160px_1fr_1fr]">
              <FormField label="Currency" required>
                {(field) => (
                  <Controller
                    control={control}
                    name="currency"
                    render={({ field: c }) => (
                      <Select
                        {...field}
                        value={c.value}
                        onChange={(e) => c.onChange(e.target.value)}
                        disabled={isEdit}
                        options={PAY_CURRENCIES.map((c) => ({ value: c, label: `${c} (${CURRENCY_SYMBOL[c]})` }))}
                      />
                    )}
                  />
                )}
              </FormField>
              <FormField label="Monthly price" error={errors.monthlyPrice?.message}>
                {(field) => (
                  <PriceInput {...field} currency={currency} placeholder="8,000" {...register("monthlyPrice")} />
                )}
              </FormField>
              <FormField label="Annual price" error={errors.annualPrice?.message}>
                {(field) => (
                  <PriceInput {...field} currency={currency} placeholder="86,400" {...register("annualPrice")} />
                )}
              </FormField>
            </div>
            <p className="-mt-2 text-xs text-ink-subtle">
              Set at least one price. Leave the other empty if the plan only bills one way.
              {isEdit && plan.prices.some((p) => p.currency !== plan.currency) && ` Prices in ${[...new Set(plan.prices.filter((p) => p.currency !== plan.currency).map((p) => p.currency))].join(", ")} are kept as they are.`}
            </p>

            <div className="rounded-lg bg-surface-page p-4">
              <p className="text-[13px] font-medium text-ink">What members see</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 sm:divide-x sm:divide-line">
                {[
                  { label: "Monthly", value: monthly, unit: "month" },
                  { label: "Annual", value: annual, unit: "year" },
                ].map((p, i) => (
                  <div key={p.label} className={cn(i === 1 && "sm:pl-6")}>
                    <p className="text-xs text-ink-muted">{p.label}</p>
                    {p.value !== undefined && !Number.isNaN(p.value) ? (
                      <p className="mt-1 text-[22px] font-medium text-ink">
                        {formatAmount(p.value, currency, false)}
                        <span className="text-xs font-normal text-ink-muted"> / {p.unit}</span>
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-ink-subtle">Not offered</p>
                    )}
                    {i === 1 && savings !== undefined && savings > 0 && (
                      <p className="mt-0.5 text-xs text-success">Saves {savings}% vs monthly</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Section>

          <Section id="plan-benefits" title="Benefits & access" description="Mapped to DANG’s existing tier and access rules">
            <FormField
              label="Access level"
              required
              hint={isEdit && plan.hasPurchases ? "Locked: people have bought this plan." : "The membership tier members on this plan get."}
            >
              {(field) => (
                <Controller
                  control={control}
                  name="tier"
                  render={({ field: c }) => (
                    <Select
                      {...field}
                      value={c.value}
                      disabled={isEdit && plan.hasPurchases}
                      onChange={(e) => c.onChange(e.target.value)}
                      options={(["baby", "boss", "leader"] as const).map((t) => ({ value: t, label: TIER_LABEL[t] }))}
                    />
                  )}
                />
              )}
            </FormField>
            <fieldset>
              <legend className="sr-only">Access rules</legend>
              <Controller
                control={control}
                name="access"
                render={({ field }) => (
                  <ul className="space-y-3.5">
                    {ACCESS_RULES.map((rule) => {
                      const checked = field.value.includes(rule.id);
                      const disabled = false;
                      return (
                        <li key={rule.id}>
                          <label className={cn("flex items-start gap-3", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
                            <Checkbox
                              checked={checked}
                              disabled={disabled}
                              onChange={(e) =>
                                field.onChange(
                                  e.target.checked
                                    ? [...field.value, rule.id]
                                    : field.value.filter((a) => a !== rule.id)
                                )
                              }
                              className="mt-0.5"
                            />
                            <span>
                              <span className={cn("block text-sm", disabled ? "text-ink-subtle" : "text-ink")}>
                                {rule.label}
                              </span>
                              <span className={cn("block text-xs", disabled ? "text-ink-subtle/80" : "text-ink-muted")}>
                                {rule.detail}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              />
              {errors.access && <p className="mt-2 text-xs text-danger">{errors.access.message}</p>}
            </fieldset>

            <fieldset className="space-y-3 border-t border-line pt-4">
              <legend className="sr-only">Pricing page</legend>
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox className="mt-0.5" {...register("showOnPricingPage")} />
                <span>
                  <span className="block text-sm text-ink">Show on the pricing page</span>
                  <span className="block text-xs text-ink-muted">Hidden plans can still be given to members from their profile.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox className="mt-0.5" {...register("isRecommended")} />
                <span>
                  <span className="block text-sm text-ink">Mark as recommended</span>
                  <span className="block text-xs text-ink-muted">Highlighted on the pricing page.</span>
                </span>
              </label>
            </fieldset>

            <div>
              <p className="text-[13px] font-medium text-ink">Member-facing benefits</p>
              <ul className="mt-2.5 space-y-2.5">
                {benefits.fields.map((b, i) => (
                  <li key={b.id}>
                    <div className="relative">
                      <Input
                        aria-label={`Benefit ${i + 1}`}
                        placeholder="e.g. Monthly live Q&A with DANG leaders"
                        invalid={Boolean(errors.benefits?.[i]?.value)}
                        className="h-11 pr-10"
                        {...register(`benefits.${i}.value`)}
                      />
                      <button
                        type="button"
                        onClick={() => benefits.remove(i)}
                        aria-label={`Remove benefit ${i + 1}`}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink hover:bg-black/5"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                    {errors.benefits?.[i]?.value && (
                      <p className="mt-1 text-xs text-danger">{errors.benefits[i]?.value?.message}</p>
                    )}
                  </li>
                ))}
              </ul>
              {benefits.fields.length < 8 && (
                <button
                  type="button"
                  onClick={() => benefits.append({ value: "" }, { shouldFocus: true })}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-500 hover:underline"
                >
                  <Plus className="size-4" aria-hidden /> Add benefit
                </button>
              )}
            </div>
          </Section>
        </div>

        <Card className="p-5 xl:sticky xl:top-6">
          <h2 className="text-[15px] font-medium text-ink">Review summary</h2>
          <p className="mt-1 text-xs text-ink-muted">Check everything before saving. Select a section to edit it.</p>
          <dl className="mt-4 divide-y divide-line text-xs">
            {[
              { label: "Plan", value: v.name?.trim() || "—", section: "plan-basics" },
              { label: "Price", value: priceSummary || "—", section: "plan-pricing" },
              {
                label: "Billing",
                value:
                  monthly !== undefined && annual !== undefined
                    ? "Monthly or annual"
                    : monthly !== undefined
                      ? "Monthly • recurring"
                      : annual !== undefined
                        ? "Annual • recurring"
                        : "—",
                section: "plan-pricing",
              },
              {
                label: "Benefits",
                value: `${TIER_LABEL[v.tier ?? "baby"]} • ${v.access?.length ?? 0} access ${v.access?.length === 1 ? "rule" : "rules"} • ${listedBenefits} listed`,
                section: "plan-benefits",
              },
              {
                label: "Availability",
                value: isEdit && plan.status === "inactive" ? "Closed to new subscriptions" : "New subscriptions",
                section: "plan-basics",
              },
              { label: "Visibility", value: v.showOnPricingPage ? `Pricing page${v.isRecommended ? " • recommended" : ""}` : "Hidden from the pricing page", section: "plan-benefits" },
            ].map((row) => (
              <div key={row.label}>
                <button
                  type="button"
                  onClick={() => scrollTo(row.section)}
                  className="flex w-full items-start justify-between gap-3 py-2.5 text-left hover:text-brand-500"
                >
                  <dt className="text-ink-muted">{row.label}</dt>
                  <dd className="text-right text-ink">{row.value}</dd>
                </button>
              </div>
            ))}
          </dl>
          <div className="mt-5 space-y-2.5">
            {isEdit && plan.status !== "draft" ? (
              <Button type="button" className="w-full" loading={busy} onClick={() => void submit("active")}>
                Save changes
              </Button>
            ) : (
              <>
                <Button type="button" className="w-full" loading={submitting === "active"} disabled={busy} onClick={() => void submit("active")}>
                  Publish plan
                </Button>
                <Button type="button" variant="outline" className="w-full" loading={submitting === "draft"} disabled={busy} onClick={() => void submit("draft")}>
                  Save draft
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="w-full py-2 text-sm font-medium text-brand-500 hover:underline disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-ink-muted">
            Cancelling with unsaved changes asks you to confirm before discarding.
          </p>
        </Card>
      </form>

      <ConfirmDialog
        open={confirmLeave}
        title="Discard unsaved changes?"
        description="Your changes to this plan haven’t been saved and will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => router.push(backHref)}
      />
    </div>
  );
}

export function EditPlanScreen({ planId }: { planId: string }) {
  const { data, isPending, isError } = usePlan(planId);
  if (isPending) return <Skeleton className="h-[600px]" />;
  if (isError)
    return (
      <div className="space-y-5">
        <BackLink href="/payments/plans">Back to Plans & Pricing</BackLink>
        <Card className="p-10 text-center text-sm text-ink-muted">This plan doesn’t exist or couldn’t be loaded.</Card>
      </div>
    );
  // Key on updatedAt so a refetch after saving doesn't leave stale defaults.
  return <PlanForm key={data.updatedAt} plan={data} />;
}
