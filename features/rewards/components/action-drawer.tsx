"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, type FieldControlProps } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useSaveAction, useTriggers } from "../hooks/use-rewards";
import type { LimitPeriod, PointAction, PointActionInput, RewardTier } from "../types";
import { CATEGORY_NAMES, PERIOD_LABEL, TIER_LABEL } from "./shared";

const schema = z.object({
  name: z.string().trim().min(2, "Name the action (at least 2 characters)").max(60, "Keep it under 60 characters"),
  category: z.string().trim().min(2, "Choose a category").max(40),
  trigger: z.string().min(1, "Choose the member activity"),
  points: z.string().trim().refine((v) => /^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 100_000, "Enter a whole number from 1 to 100,000"),
  limitPeriod: z.enum(["none", "day", "week", "month", "ever"], { message: "Choose how often it can be earned" }),
  limitCount: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100, "1 to 100"),
  description: z.string().max(200, "Keep it under 200 characters"),
  active: z.boolean(),
  revokeIfRemoved: z.boolean(),
  dailyTask: z.boolean(),
  minTier: z.enum(["free", "baby", "boss", "leader", "inner_circle"]),
});
type Values = z.infer<typeof schema>;

export const softField = "h-12 w-full rounded-lg border border-line bg-surface-page px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-500 focus:bg-white aria-[invalid=true]:border-danger";
export const toggleClass = "h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6";

export function native({ invalid, ...rest }: FieldControlProps) {
  return { ...rest, "aria-invalid": invalid || undefined };
}

const TIER_OPTIONS = (Object.keys(TIER_LABEL) as RewardTier[]).map((value) => ({ value, label: TIER_LABEL[value] }));

export function ActionDrawer({ open, action, onClose }: { open: boolean; action?: PointAction; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label={action ? "Edit action points" : "Create action points"} placement="right" className="max-w-[600px]">
      {open && <Body key={action?.id ?? "new"} action={action} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ action, onClose }: { action?: PointAction; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const save = useSaveAction();
  const triggers = useTriggers();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: action
      ? { ...action, points: String(action.points), limitCount: String(action.limitCount || 1) }
      : { name: "", category: "", trigger: "", points: "", limitPeriod: "none", limitCount: "1", description: "", active: true, revokeIfRemoved: true, dailyTask: false, minTier: "free" },
  });
  const period = useWatch({ control, name: "limitPeriod" });
  const categories = action && !CATEGORY_NAMES.some((c) => c.toLowerCase() === action.category.toLowerCase()) ? [...CATEGORY_NAMES, action.category] : CATEGORY_NAMES;

  const submit = handleSubmit((v) => {
    const input: PointActionInput = {
      name: v.name.trim(),
      category: v.category,
      trigger: v.trigger,
      points: Number(v.points),
      limitPeriod: v.limitPeriod as LimitPeriod,
      limitCount: Number(v.limitCount),
      description: v.description.trim(),
      active: v.active,
      revokeIfRemoved: v.revokeIfRemoved,
      dailyTask: v.dailyTask,
      minTier: v.minTier as RewardTier,
    };
    save.mutate(
      { input, id: action?.id },
      {
        onSuccess: () => {
          push({ tone: "success", title: action ? "Action updated" : "Action created", description: `${input.name} · ${input.points} pts` });
          onClose();
        },
        onError: (e) => push({ tone: "error", title: "Couldn't save the action", description: errorMessage(e) }),
      }
    );
  });

  const toggle = (name: "active" | "revokeIfRemoved" | "dailyTask", title: string, hint?: string) => (
    <label className="flex items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </span>
      <Controller control={control} name={name} render={({ field }) => <Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} className={toggleClass} />} />
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 className="text-xl font-medium">{action ? "Edit Action Points" : "Create Action Points"}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
        <FormField label="Action Name" required error={errors.name?.message}>
          {(c) => <input {...native(c)} autoFocus maxLength={60} className={softField} {...register("name")} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Category" error={errors.category?.message}>
            {(c) => <Select {...c} placeholder="Select" options={categories.map((k) => ({ value: k, label: k }))} className="h-12 bg-surface-page" {...register("category")} />}
          </FormField>
          <FormField label="Member activity" required error={errors.trigger?.message} hint="What the member does to earn it">
            {(c) => (
              <Select
                {...c}
                placeholder={triggers.isPending ? "Loading…" : "Select"}
                options={(triggers.data ?? []).map((t) => ({ value: t.code, label: t.live ? t.label : `${t.label} (not live yet)` }))}
                className="h-12 bg-surface-page"
                {...register("trigger")}
              />
            )}
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <FormField label="Points" error={errors.points?.message}>
            {(c) => <input {...native(c)} inputMode="numeric" placeholder="e.g. 10" className={softField} {...register("points")} />}
          </FormField>
          <FormField label="Frequency" error={errors.limitPeriod?.message}>
            {(c) => <Select {...c} options={(Object.keys(PERIOD_LABEL) as LimitPeriod[]).map((k) => ({ value: k, label: k === "ever" ? "Only ever" : PERIOD_LABEL[k] }))} className="h-12 bg-surface-page" {...register("limitPeriod")} />}
          </FormField>
          {period !== "none" && (
            <FormField label="Times" error={errors.limitCount?.message}>
              {(c) => <input {...native(c)} inputMode="numeric" className={`${softField} w-20 text-center`} {...register("limitCount")} />}
            </FormField>
          )}
        </div>
        <FormField label="Description" error={errors.description?.message}>
          {(c) => <textarea {...native(c)} rows={3} maxLength={200} placeholder="Enter Description" className={`${softField} h-auto py-3`} {...register("description")} />}
        </FormField>
        <section className="border-t border-line pt-5">
          <h3 className="mb-2 text-lg font-medium">Additional Settings</h3>
          {toggle("active", "Status", "This action will be made available immediately")}
          {toggle("revokeIfRemoved", "Take the points back if the content is removed", "For posts and replies a moderator removes")}
          {toggle("dailyTask", "Can be one of Today's three", "Picked only when every tier can earn it")}
          <div className="flex items-center justify-between gap-4 py-2">
            <label htmlFor="tier" className="text-sm font-medium">Member Tier Eligibility</label>
            <div className="w-56">
              <Select id="tier" options={TIER_OPTIONS} className="h-11 bg-surface-page" {...register("minTier")} />
            </div>
          </div>
        </section>
      </div>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="dark" loading={save.isPending}>
          {action ? "Save changes" : "Create Action"}
        </Button>
      </footer>
    </form>
  );
}
