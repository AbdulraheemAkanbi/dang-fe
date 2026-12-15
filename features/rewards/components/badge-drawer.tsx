"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useSaveBadge } from "../hooks/use-rewards";
import type { Badge, BadgeCriterion, BadgeInput, Rarity } from "../types";
import { native, softField, toggleClass } from "./action-drawer";
import { BadgeArt, RARITY, TINT } from "./shared";

const EMOJI = ["🍀", "👑", "💫", "✍️", "🔥", "💎", "🌟", "🎯", "🏆", "💜", "🚀", "🌸"];
const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];
const RARITY_TINT: Record<Rarity, Badge["tint"]> = { common: "green", uncommon: "blue", rare: "violet", epic: "pink", legendary: "amber" };

/** How a badge is earned. The number goes in `threshold`; MANUAL is given by hand. */
export const CRITERIA: Record<BadgeCriterion, { label: string; unit?: string }> = {
  posts_30_days: { label: "Posts in 30 days", unit: "posts" },
  replies_30_days: { label: "Replies in 30 days", unit: "replies" },
  check_ins_7_days: { label: "Check-ins in 7 days", unit: "check-ins" },
  streak_days: { label: "Streak length", unit: "days in a row" },
  challenges_completed: { label: "Challenges finished", unit: "challenges" },
  lifetime_points: { label: "Points earned, all time", unit: "points" },
  manual: { label: "Given by hand" },
};

const schema = z
  .object({
    emoji: z.string().trim().min(1, "Pick an emoji").max(16, "Use a single emoji"),
    name: z.string().trim().min(2, "Name the badge (at least 2 characters)").max(40, "Keep it under 40 characters"),
    description: z.string().trim().max(200, "Keep it under 200 characters"),
    rarity: z.enum(["common", "uncommon", "rare", "epic", "legendary"]),
    points: z.string().refine((v) => /^\d+$/.test(v) && Number(v) <= 100_000, "Enter a whole number up to 100,000"),
    criterion: z.enum(["posts_30_days", "replies_30_days", "check_ins_7_days", "streak_days", "challenges_completed", "lifetime_points", "manual"]),
    threshold: z.string(),
    active: z.boolean(),
  })
  .refine((v) => v.criterion === "manual" || (/^\d+$/.test(v.threshold) && Number(v.threshold) >= 1 && Number(v.threshold) <= 1_000_000), { path: ["threshold"], message: "Enter how many" });
type Values = z.infer<typeof schema>;

export function BadgeDrawer({ open, badge, onClose }: { open: boolean; badge?: Badge; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label={badge ? "Edit badge" : "Create new badge"} placement="right" className="max-w-[600px]">
      {open && <Body key={badge?.id ?? "new"} badge={badge} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ badge, onClose }: { badge?: Badge; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const save = useSaveBadge();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: badge
      ? { emoji: badge.emoji, name: badge.name, description: badge.description, rarity: badge.rarity, points: String(badge.points), criterion: badge.criterion, threshold: badge.threshold ? String(badge.threshold) : "", active: badge.active }
      : { emoji: "🌟", name: "", description: "", rarity: "common", points: "100", criterion: "posts_30_days", threshold: "10", active: true },
  });
  const [emoji, name, rarity, criterion] = useWatch({ control, name: ["emoji", "name", "rarity", "criterion"] });
  const tint = RARITY_TINT[rarity as Rarity];
  const unit = CRITERIA[criterion as BadgeCriterion].unit;

  const submit = handleSubmit((v) => {
    const input: BadgeInput = {
      emoji: v.emoji.trim(),
      name: v.name.trim(),
      description: v.description.trim(),
      rarity: v.rarity,
      points: Number(v.points),
      criterion: v.criterion,
      threshold: v.criterion === "manual" ? null : Number(v.threshold),
      active: v.active,
    };
    save.mutate(
      { input, id: badge?.id },
      {
        onSuccess: (b) => {
          push({ tone: "success", title: badge ? "Badge updated" : "Badge created", description: `${b.emoji || input.emoji} ${b.name || input.name}` });
          onClose();
        },
        onError: (e) => push({ tone: "error", title: "Couldn't save the badge", description: errorMessage(e) }),
      }
    );
  });

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 className="text-xl font-medium">{badge ? "Edit Badge" : "Create New Badge"}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
        <div className="flex flex-wrap items-start gap-5">
          <div className={cn("flex w-44 flex-col items-center rounded-xl p-4 text-center", TINT[tint].card)} aria-label="Badge preview">
            <BadgeArt badge={{ emoji: emoji || "❔", tint, imageUrl: badge?.imageUrl }} />
            <p className="mt-3 text-sm font-medium">{name || "Badge name"}</p>
            <span className={cn("mt-1 rounded px-1.5 py-0.5 text-[10px] capitalize", RARITY[rarity as Rarity])}>{rarity}</span>
          </div>
          <div className="min-w-[220px] flex-1 space-y-3">
            <FormField label="Emoji" error={errors.emoji?.message}>
              {(c) => <input {...native(c)} className={cn(softField, "text-xl")} {...register("emoji")} />}
            </FormField>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Suggested emoji">
              {EMOJI.map((e) => (
                <button key={e} type="button" onClick={() => setValue("emoji", e, { shouldValidate: true })} className={cn("flex size-9 items-center justify-center rounded-md text-lg hover:bg-surface-page", emoji === e && "bg-brand-50 ring-1 ring-brand-500")}>
                  {e}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-muted">The card colour follows the rarity.</p>
          </div>
        </div>
        <FormField label="Badge Name" required error={errors.name?.message}>
          {(c) => <input {...native(c)} maxLength={40} className={softField} {...register("name")} />}
        </FormField>
        <FormField label="Short Description" error={errors.description?.message}>
          {(c) => <input {...native(c)} maxLength={200} placeholder="e.g. Replies to 50+ posts in a month" className={softField} {...register("description")} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Rarity">
            {(c) => <Select {...c} options={RARITIES.map((r) => ({ value: r, label: r[0]!.toUpperCase() + r.slice(1) }))} className="h-12 bg-surface-page" {...register("rarity")} />}
          </FormField>
          <FormField label="Points awarded" error={errors.points?.message}>
            {(c) => <input {...native(c)} inputMode="numeric" className={softField} {...register("points")} />}
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <FormField label="Earning Criteria">
            {(c) => <Select {...c} options={(Object.keys(CRITERIA) as BadgeCriterion[]).map((k) => ({ value: k, label: CRITERIA[k].label }))} className="h-12 bg-surface-page" {...register("criterion")} />}
          </FormField>
          {criterion !== "manual" && (
            <FormField label={unit ? `How many ${unit}` : "How many"} error={errors.threshold?.message}>
              {(c) => <input {...native(c)} inputMode="numeric" className={`${softField} w-32 text-center`} {...register("threshold")} />}
            </FormField>
          )}
        </div>
        <p className="-mt-2 text-xs text-ink-muted">
          {criterion === "manual" ? "Nobody earns it automatically. Give it from a member’s rewards page." : "Members earn it automatically the moment they reach this."}
        </p>
        {badge && (
          <label className="flex items-center justify-between gap-4 border-t border-line pt-4">
            <span>
              <span className="block text-sm font-medium">Status</span>
              <span className="block text-xs text-ink-muted">Switched off badges stop being earned. Members keep the ones they have.</span>
            </span>
            <Controller control={control} name="active" render={({ field }) => <Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} className={toggleClass} />} />
          </label>
        )}
      </div>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="dark" loading={save.isPending}>
          {badge ? "Save changes" : "Create Badge"}
        </Button>
      </footer>
    </form>
  );
}
