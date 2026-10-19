"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, type FieldControlProps } from "@/components/ui/form-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { PLANS } from "@/features/members/data/mock";
import type { PlanId } from "@/features/members/types";
import { useToastStore } from "@/stores/toast-store";
import { useSaveAction } from "../hooks/use-rewards";
import type { ActionCategory, Frequency, PointAction } from "../types";
import { CATEGORY, FREQUENCY } from "./shared";

const schema = z.object({
  name: z.string().trim().min(3, "Name the action (at least 3 characters)"),
  category: z.enum(["community", "events", "challenges", "learning"], { message: "Choose a category" }),
  points: z.string().trim().refine((v) => /^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 100_000, "Enter a whole number of points"),
  frequency: z.enum(["per-action", "per-day", "per-week", "once"], { message: "Choose how often it can be earned" }),
  description: z.string(),
  active: z.boolean(),
  excludeSpam: z.boolean(),
  requireApproval: z.boolean(),
  tier: z.string(),
});
type Values = z.infer<typeof schema>;

export const softField = "h-12 w-full rounded-lg border border-line bg-surface-page px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-500 focus:bg-white aria-[invalid=true]:border-danger";
export const toggleClass = "h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6";

export function native({ invalid, ...rest }: FieldControlProps) {
  return { ...rest, "aria-invalid": invalid || undefined };
}

const TIER_OPTIONS = [{ value: "all", label: "All Tiers" }, ...(["baby", "boss", "leader"] as PlanId[]).map((id) => ({ value: id, label: `${PLANS[id].name} and above` }))];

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
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: action
      ? { ...action, points: String(action.points), tier: action.tiers[0] ?? "all" }
      : { name: "", points: "", description: "", active: true, excludeSpam: true, requireApproval: false, tier: "all" },
  });

  const submit = handleSubmit((v) => {
    const tierIndex = (["baby", "boss", "leader"] as PlanId[]).indexOf(v.tier as PlanId);
    const input: Omit<PointAction, "id"> = {
      name: v.name.trim(),
      category: v.category as ActionCategory,
      points: Number(v.points),
      frequency: v.frequency as Frequency,
      description: v.description.replace(/<[^>]+>/g, "").trim() || v.name.trim(),
      active: v.active,
      excludeSpam: v.excludeSpam,
      requireApproval: v.requireApproval,
      tiers: tierIndex < 0 ? [] : (["baby", "boss", "leader"] as PlanId[]).slice(tierIndex),
    };
    save.mutate(
      { input, id: action?.id },
      {
        onSuccess: () => {
          push({ tone: "success", title: action ? "Action updated" : "Action created", description: `${input.name} · ${input.points} pts` });
          onClose();
        },
        onError: () => push({ tone: "error", title: "Couldn't save the action" }),
      }
    );
  });

  const toggle = (name: "active" | "excludeSpam" | "requireApproval", title: string, hint?: string) => (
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
          {(c) => <input {...native(c)} autoFocus className={softField} {...register("name")} />}
        </FormField>
        <FormField label="Category" error={errors.category?.message}>
          {(c) => (
            <Select
              {...c}
              placeholder="Select"
              options={(Object.keys(CATEGORY) as ActionCategory[]).map((k) => ({ value: k, label: CATEGORY[k].label }))}
              className="h-12 bg-surface-page"
              {...register("category")}
            />
          )}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Points" error={errors.points?.message}>
            {(c) => <input {...native(c)} inputMode="numeric" placeholder="e.g. 10" className={softField} {...register("points")} />}
          </FormField>
          <FormField label="Frequency" error={errors.frequency?.message}>
            {(c) => (
              <Select
                {...c}
                placeholder="Select"
                options={(Object.keys(FREQUENCY) as Frequency[]).map((k) => ({ value: k, label: FREQUENCY[k] }))}
                className="h-12 bg-surface-page"
                {...register("frequency")}
              />
            )}
          </FormField>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium">Description</p>
          <Controller control={control} name="description" render={({ field }) => <RichTextEditor label="Action description" value={field.value} onChange={field.onChange} placeholder="Enter Description" />} />
        </div>
        <section className="border-t border-line pt-5">
          <h3 className="mb-2 text-lg font-medium">Additional Settings</h3>
          {toggle("active", "Status", "This action will be made available immediately")}
          {toggle("excludeSpam", "Exclude spam or low quality content")}
          {toggle("requireApproval", "Require approval (e.g. first time post)")}
          <div className="flex items-center justify-between gap-4 py-2">
            <label htmlFor="tier" className="text-sm font-medium">Member Tier Eligibility</label>
            <div className="w-52">
              <Select id="tier" options={TIER_OPTIONS} className="h-11 bg-surface-page" {...register("tier")} />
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
