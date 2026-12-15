"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Controller, useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useAllActions, useBadges, useSaveChallenge } from "../hooks/use-rewards";
import type { Challenge, ChallengeInput } from "../types";
import { native, softField, toggleClass } from "./action-drawer";

const CATEGORIES = ["Personal Growth", "Wellness", "Finance", "Career", "Community", "Learning"];

const ymd = (iso: string) => iso.slice(0, 10);
/** Default schedule for a new challenge: today → 30 days from now. */
function defaultDates(): { startDate: string; endDate: string } {
  const now = Date.now();
  return { startDate: ymd(new Date(now).toISOString()), endDate: ymd(new Date(now + 30 * 86_400_000).toISOString()) };
}

const whole = (min: number, max: number, msg: string) => z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, msg);

const schema = z
  .object({
    title: z.string().trim().min(3, "Give the challenge a title").max(80, "Keep it under 80 characters"),
    subtitle: z.string().trim().max(120, "Keep the tagline under 120 characters"),
    category: z.string().min(2, "Choose a category"),
    description: z.string().max(2000, "Keep it under 2,000 characters"),
    startDate: z.string().min(1, "Choose a start date"),
    endDate: z.string().min(1, "Choose an end date"),
    allowLateJoiners: z.boolean(),
    goals: z.array(z.object({ actionId: z.string().min(1, "Pick a point rule"), target: whole(1, 1000, "1 to 1,000") })).min(1, "Add at least one goal"),
    oncePerDay: z.boolean(),
    publicProgress: z.boolean(),
    points: whole(0, 100_000, "0 to 100,000 points"),
    badgeId: z.string(),
    publish: z.enum(["draft", "published"]),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate > v.startDate, { path: ["endDate"], message: "End date must be after the start" });
type Values = z.infer<typeof schema>;

export function ChallengeDrawer({ open, challenge, onClose }: { open: boolean; challenge?: Challenge; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label={challenge ? "Edit challenge" : "Create challenge"} placement="right" className="max-w-[600px]">
      {open && <Body key={challenge?.id ?? "new"} challenge={challenge} onClose={onClose} />}
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="-mx-6 bg-surface-page px-6 py-2 text-xs font-medium text-ink-muted">{title}</h3>
      <div className="space-y-4 py-4">{children}</div>
    </section>
  );
}

function Check({ control, name, label, disabled }: { control: Control<Values>; name: "oncePerDay" | "publicProgress"; label: string; disabled?: boolean }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={field.value} disabled={disabled} onChange={(e) => field.onChange(e.target.checked)} />
          {label}
        </label>
      )}
    />
  );
}

function Body({ challenge, onClose }: { challenge?: Challenge; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const save = useSaveChallenge();
  const { data: badges } = useBadges();
  const { data: actions } = useAllActions();
  const [cover, setCover] = useState<File | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const ended = challenge?.status === "ended";
  /** Goals are fixed once someone has joined. */
  const goalsLocked = Boolean(challenge && challenge.participants > 0);
  const categories = challenge?.category && !CATEGORIES.includes(challenge.category) ? [...CATEGORIES, challenge.category] : CATEGORIES;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: challenge
      ? {
          title: challenge.title,
          subtitle: challenge.subtitle,
          category: challenge.category,
          description: challenge.description,
          startDate: ymd(challenge.startsAt),
          endDate: ymd(challenge.endsAt),
          allowLateJoiners: challenge.allowLateJoiners,
          goals: challenge.goals.length ? challenge.goals.map((g) => ({ actionId: g.actionId, target: String(g.target) })) : [{ actionId: "", target: "10" }],
          oncePerDay: challenge.oncePerDay,
          publicProgress: challenge.publicProgress,
          points: String(challenge.points),
          badgeId: challenge.badgeId ?? "",
          publish: challenge.status === "draft" ? "draft" : "published",
        }
      : {
          title: "",
          subtitle: "",
          category: "",
          description: "",
          ...defaultDates(),
          allowLateJoiners: true,
          goals: [{ actionId: "", target: "10" }],
          oncePerDay: true,
          publicProgress: true,
          points: "",
          badgeId: "",
          publish: "published",
        },
  });
  const goals = useFieldArray({ control, name: "goals" });
  const [start, end] = useWatch({ control, name: ["startDate", "endDate"] });
  const days = start && end ? Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000)) : 0;
  const actionOptions = (actions?.items ?? []).map((a) => ({ value: a.id, label: a.active ? a.name : `${a.name} (off)` }));
  // A goal whose rule isn't in the first 100 still needs a label.
  for (const g of challenge?.goals ?? []) if (!actionOptions.some((o) => o.value === g.actionId)) actionOptions.push({ value: g.actionId, label: g.actionName ?? "Point rule" });

  const submit = handleSubmit((v) => {
    const input: ChallengeInput = {
      title: v.title.trim(),
      subtitle: v.subtitle.trim(),
      description: v.description.trim(),
      category: v.category,
      cover,
      removeCover: removeCover && !cover,
      startsAt: new Date(`${v.startDate}T00:00`).toISOString(),
      endsAt: new Date(`${v.endDate}T23:59`).toISOString(),
      points: Number(v.points),
      allowLateJoiners: v.allowLateJoiners,
      goals: v.goals.map((g) => ({ actionId: g.actionId, target: Number(g.target) })),
      oncePerDay: v.oncePerDay,
      publicProgress: v.publicProgress,
      badgeId: v.badgeId || null,
      publish: v.publish === "published",
    };
    save.mutate(
      { input, id: challenge?.id },
      {
        onSuccess: () => {
          push({ tone: "success", title: challenge ? "Challenge updated" : input.publish ? "Challenge published" : "Challenge saved as draft", description: input.title });
          onClose();
        },
        onError: (e) => push({ tone: "error", title: "Couldn't save the challenge", description: errorMessage(e) }),
      }
    );
  });

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 className="text-xl font-medium">{ended ? "Ended Challenge" : challenge ? "Edit Challenge" : "Create Challenge"}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" />
        </button>
      </header>
      <fieldset disabled={ended} className="min-h-0 flex-1 overflow-y-auto px-6">
        {ended && <p className="mt-4 rounded-lg bg-surface-page px-4 py-3 text-sm text-ink-muted">This challenge has ended. Ended challenges can’t be changed.</p>}
        <Section title="Basic Information">
          <FormField label="Challenge Title" required error={errors.title?.message}>
            {(c) => <input {...native(c)} autoFocus maxLength={80} className={softField} {...register("title")} />}
          </FormField>
          <FormField label="Tagline" error={errors.subtitle?.message}>
            {(c) => <input {...native(c)} maxLength={120} placeholder="e.g. Move, reflect, grow" className={softField} {...register("subtitle")} />}
          </FormField>
          <FormField label="Category" error={errors.category?.message}>
            {(c) => <Select {...c} placeholder="Select" options={categories.map((x) => ({ value: x, label: x }))} className="h-12 bg-surface-page" {...register("category")} />}
          </FormField>
          <FormField label="Description" error={errors.description?.message}>
            {(c) => <textarea {...native(c)} rows={4} maxLength={2000} placeholder="Enter Description" className={`${softField} h-auto py-3`} {...register("description")} />}
          </FormField>
          <div>
            <p className="mb-2 text-[13px] font-medium">Cover image</p>
            <FileDropzone
              value={cover}
              existingUrl={removeCover ? undefined : challenge?.coverUrl}
              onChange={(f) => {
                setCover(f);
                if (!f && challenge?.coverUrl) setRemoveCover(true);
              }}
              accept={["image/png", "image/jpeg"]}
              title="Drop your file or browse"
              hint="800×800px · PNG or JPEG · up to 5MB"
              boxClassName="h-36 w-full bg-surface-page"
            />
          </div>
        </Section>

        <Section title="Schedule">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Start Date" error={errors.startDate?.message}>
              {(c) => <input {...native(c)} type="date" className={softField} {...register("startDate")} />}
            </FormField>
            <FormField label="End Date" error={errors.endDate?.message}>
              {(c) => <input {...native(c)} type="date" className={softField} {...register("endDate")} />}
            </FormField>
          </div>
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block text-sm font-medium">Allow Late Joiners</span>
              <span className="block text-xs text-ink-muted">Members can join after the challenge has started</span>
            </span>
            <Controller control={control} name="allowLateJoiners" render={({ field }) => <Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} className={toggleClass} />} />
          </label>
        </Section>

        <Section title="Details">
          <div>
            <p className="mb-1 text-[13px] font-medium">Challenge Goals</p>
            <p className="mb-3 text-xs text-ink-muted">
              {goalsLocked ? "Members have joined, so the goals can’t change any more." : `Each goal counts a point rule. Members finish when every goal is met within ${days || "—"} days.`}
            </p>
            <ul className="space-y-3">
              {goals.fields.map((g, i) => (
                <li key={g.id} className="flex flex-wrap items-center gap-3">
                  <div className="min-w-[220px] flex-1">
                    <Select aria-label={`Goal ${i + 1} point rule`} placeholder="Pick a point rule" disabled={goalsLocked} options={actionOptions} className="h-11 bg-surface-page" {...register(`goals.${i}.actionId`)} />
                  </div>
                  <input aria-label={`Goal ${i + 1} target`} inputMode="numeric" disabled={goalsLocked} className="h-11 w-16 rounded-lg border border-line bg-surface-page text-center text-sm" {...register(`goals.${i}.target`)} />
                  <span className="text-sm text-ink-muted">times</span>
                  {goals.fields.length > 1 && !goalsLocked && (
                    <button type="button" aria-label={`Remove goal ${i + 1}`} onClick={() => goals.remove(i)} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                  {(errors.goals?.[i]?.actionId || errors.goals?.[i]?.target) && <p className="w-full text-xs text-danger">{errors.goals?.[i]?.actionId?.message ?? errors.goals?.[i]?.target?.message}</p>}
                </li>
              ))}
            </ul>
            {errors.goals?.root && <p className="mt-1 text-xs text-danger">{errors.goals.root.message}</p>}
            {!goalsLocked && goals.fields.length < 10 && (
              <button type="button" onClick={() => goals.append({ actionId: "", target: "5" })} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-500 hover:underline">
                <Plus className="size-4" aria-hidden /> Add a goal
              </button>
            )}
          </div>
          <div className="space-y-3">
            <Check control={control} name="oncePerDay" label="Limit to one completion per day per action" disabled={goalsLocked} />
            <Check control={control} name="publicProgress" label="Show progress publicly on dashboard" />
          </div>
        </Section>

        <Section title="Reward">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Points" error={errors.points?.message}>
              {(c) => <input {...native(c)} inputMode="numeric" placeholder="e.g. 50" className={softField} {...register("points")} />}
            </FormField>
            <FormField label="Badge">
              {(c) => <Select {...c} placeholder="No badge" options={(badges ?? []).filter((b) => b.active || b.id === challenge?.badgeId).map((b) => ({ value: b.id, label: `${b.emoji} ${b.name}` }))} className="h-12 bg-surface-page" {...register("badgeId")} />}
            </FormField>
          </div>
          {(!challenge || challenge.status === "draft") && (
            <FormField label="Publish Status">
              {(c) => (
                <Select
                  {...c}
                  options={[
                    { value: "published", label: "Publish (goes live on the start date)" },
                    { value: "draft", label: "Save as draft" },
                  ]}
                  className="h-12 bg-surface-page"
                  {...register("publish")}
                />
              )}
            </FormField>
          )}
        </Section>
      </fieldset>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          {ended ? "Close" : "Cancel"}
        </Button>
        {!ended && (
          <Button type="submit" variant="dark" loading={save.isPending}>
            {challenge ? "Save changes" : "Create Challenge"}
          </Button>
        )}
      </footer>
    </form>
  );
}
