"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useCreateBadge } from "../hooks/use-rewards";
import type { Badge } from "../types";
import { native, softField } from "./action-drawer";
import { BadgeArt, RARITY, TINT } from "./shared";

const EMOJI = ["🍀", "👑", "💫", "✍️", "🔥", "💎", "🌟", "🎯", "🏆", "💜", "🚀", "🌸"];

const schema = z.object({
  emoji: z.string().trim().min(1, "Pick an emoji").max(8, "Use a single emoji"),
  name: z.string().trim().min(3, "Name the badge (at least 3 characters)"),
  description: z.string().trim().min(5, "Add a short description").max(80, "Keep it under 80 characters"),
  rarity: z.enum(["common", "rare", "legendary"]),
  tint: z.enum(["green", "pink", "amber", "blue", "violet"]),
  points: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 0, "Enter a whole number"),
  criteria: z.string(),
});
type Values = z.infer<typeof schema>;

export function BadgeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label="Create new badge" placement="right" className="max-w-[600px]">
      {open && <Body onClose={onClose} />}
    </Dialog>
  );
}

function Body({ onClose }: { onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const create = useCreateBadge();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { emoji: "🌟", name: "", description: "", rarity: "common", tint: "violet", points: "100", criteria: "" },
  });
  const [emoji, tint, name, rarity] = useWatch({ control, name: ["emoji", "tint", "name", "rarity"] });

  const submit = handleSubmit((v) => {
    setServerError(null);
    create.mutate(
      { ...v, points: Number(v.points), name: v.name.trim(), description: v.description.trim() },
      {
        onSuccess: (b) => {
          push({ tone: "success", title: "Badge created", description: `${b.emoji} ${b.name}` });
          onClose();
        },
        onError: (e) => setServerError(e.message),
      }
    );
  });

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 className="text-xl font-medium">Create New Badge</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
        <div className="flex flex-wrap items-start gap-5">
          <div className={cn("flex w-44 flex-col items-center rounded-xl p-4 text-center", TINT[tint as Badge["tint"]].card)} aria-label="Badge preview">
            <BadgeArt badge={{ emoji: emoji || "❔", tint: tint as Badge["tint"] }} />
            <p className="mt-3 text-sm font-medium">{name || "Badge name"}</p>
            <span className={cn("mt-1 rounded px-1.5 py-0.5 text-[10px] capitalize", RARITY[rarity as Badge["rarity"]])}>{rarity}</span>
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
            <Controller
              control={control}
              name="tint"
              render={({ field }) => (
                <div className="flex gap-2" role="radiogroup" aria-label="Card colour">
                  {(Object.keys(TINT) as Badge["tint"][]).map((t) => (
                    <button key={t} type="button" role="radio" aria-checked={field.value === t} aria-label={t} onClick={() => field.onChange(t)} className={cn("size-7 rounded-full border-2", TINT[t].blob, field.value === t ? "border-brand-500" : "border-white")} />
                  ))}
                </div>
              )}
            />
          </div>
        </div>
        <FormField label="Badge Name" required error={errors.name?.message}>
          {(c) => <input {...native(c)} className={softField} {...register("name")} />}
        </FormField>
        <FormField label="Short Description" error={errors.description?.message}>
          {(c) => <input {...native(c)} placeholder="e.g. Replies to 50+ posts in a month" className={softField} {...register("description")} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Rarity">
            {(c) => (
              <Select
                {...c}
                options={[
                  { value: "common", label: "Common" },
                  { value: "rare", label: "Rare" },
                  { value: "legendary", label: "Legendary" },
                ]}
                className="h-12 bg-surface-page"
                {...register("rarity")}
              />
            )}
          </FormField>
          <FormField label="Points awarded" error={errors.points?.message}>
            {(c) => <input {...native(c)} inputMode="numeric" className={softField} {...register("points")} />}
          </FormField>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium">Earning Criteria</p>
          <Controller control={control} name="criteria" render={({ field }) => <RichTextEditor label="Earning criteria" value={field.value} onChange={field.onChange} placeholder="Explain exactly how a member earns this badge" />} />
        </div>
        {serverError && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {serverError}
          </p>
        )}
      </div>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="dark" loading={create.isPending}>
          Create Badge
        </Button>
      </footer>
    </form>
  );
}
