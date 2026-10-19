"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { FormField } from "@/components/ui/form-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/stores/toast-store";
import { useBadges, useSaveChallenge } from "../hooks/use-rewards";
import type { Challenge, ChallengeInput, GoalKind } from "../types";
import { native, softField, toggleClass } from "./action-drawer";

const CATEGORIES = ["Personal Growth", "Wellness", "Finance", "Career", "Community", "Learning"];
const GOALS: { value: GoalKind; label: string; unit: string }[] = [
  { value: "actions", label: "Complete a set of actions", unit: "actions" },
  { value: "streak", label: "Keep a daily streak", unit: "day streak" },
  { value: "posts", label: "Publish posts", unit: "posts" },
  { value: "events", label: "Attend events", unit: "events" },
];

const ymd = (iso: string) => iso.slice(0, 10);
const hasStarted = (iso: string) => new Date(iso).getTime() <= Date.now();
/** Default schedule for a new challenge: today → 30 days from now. */
function defaultDates(): { startDate: string; endDate: string } {
  const now = Date.now();
  return { startDate: ymd(new Date(now).toISOString()), endDate: ymd(new Date(now + 30 * 86_400_000).toISOString()) };
}

const schema = z
  .object({
    title: z.string().trim().min(3, "Give the challenge a title"),
    subtitle: z.string().trim().max(60, "Keep the tagline under 60 characters"),
    category: z.string().min(1, "Choose a category"),
    type: z.enum(["personal-growth", "virtual", "in-person"]),
    description: z.string(),
    startDate: z.string().min(1, "Choose a start date"),
    endDate: z.string().min(1, "Choose an end date"),
    allowLateJoiners: z.boolean(),
    goalKind: z.enum(["actions", "streak", "posts", "events"]),
    goalTarget: z.string().refine((v) => /^\d+$/.test(v) && Number(v) > 0, "Enter a target"),
    anyOrder: z.boolean(),
    oncePerDay: z.boolean(),
    publicProgress: z.boolean(),
    points: z.string().refine((v) => /^\d+$/.test(v) && Number(v) > 0, "Enter the points reward"),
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

function Check({ control, name, label }: { control: Control<Values>; name: "anyOrder" | "oncePerDay" | "publicProgress"; label: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />
          {label}
        </label>
      )}
    />
  );
}

function Body({ challenge, onClose }: { challenge?: Challenge; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const save = useSaveChallenge();
  const { data: badgeData } = useBadges();
  const [cover, setCover] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | undefined>(challenge?.coverUrl);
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
          type: challenge.type,
          description: challenge.description,
          startDate: ymd(challenge.startsAt),
          endDate: ymd(challenge.endsAt),
          allowLateJoiners: challenge.allowLateJoiners,
          goalKind: challenge.goal.kind,
          goalTarget: String(challenge.goal.target),
          anyOrder: challenge.anyOrder,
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
          type: "virtual",
          description: "",
          ...defaultDates(),
          allowLateJoiners: true,
          goalKind: "actions",
          goalTarget: "10",
          anyOrder: true,
          oncePerDay: true,
          publicProgress: true,
          points: "",
          badgeId: "",
          publish: "published",
        },
  });

  const [start, end, goalKind] = useWatch({ control, name: ["startDate", "endDate", "goalKind"] });
  const days = start && end ? Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000)) : 0;

  const submit = handleSubmit((v) => {
    const startsAt = new Date(`${v.startDate}T00:00`).toISOString();
    const endsAt = new Date(`${v.endDate}T23:59`).toISOString();
    const live = v.publish === "published" && hasStarted(startsAt);
    const input: ChallengeInput = {
      title: v.title.trim(),
      subtitle: v.subtitle.trim() || v.category,
      description: v.description,
      category: v.category,
      type: v.type,
      ...(coverUrl ? { coverUrl } : {}),
      startsAt,
      endsAt,
      points: Number(v.points),
      status: v.publish === "draft" ? "draft" : live ? "active" : "published",
      allowLateJoiners: v.allowLateJoiners,
      goal: { kind: v.goalKind, target: Number(v.goalTarget), days },
      anyOrder: v.anyOrder,
      oncePerDay: v.oncePerDay,
      publicProgress: v.publicProgress,
      badgeId: v.badgeId || null,
    };
    save.mutate(
      { input, id: challenge?.id },
      {
        onSuccess: () => {
          push({ tone: "success", title: challenge ? "Challenge updated" : input.status === "draft" ? "Challenge saved as draft" : "Challenge created", description: input.title });
          onClose();
        },
        onError: () => push({ tone: "error", title: "Couldn't save the challenge" }),
      }
    );
  });

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 className="text-xl font-medium">{challenge ? "Edit Challenge" : "Create Challenge"}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6">
        <Section title="Basic Information">
          <FormField label="Challenge Title" required error={errors.title?.message}>
            {(c) => <input {...native(c)} autoFocus className={softField} {...register("title")} />}
          </FormField>
          <FormField label="Tagline" error={errors.subtitle?.message}>
            {(c) => <input {...native(c)} placeholder="e.g. Move, reflect, grow" className={softField} {...register("subtitle")} />}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" error={errors.category?.message}>
              {(c) => <Select {...c} placeholder="Select" options={CATEGORIES.map((x) => ({ value: x, label: x }))} className="h-12 bg-surface-page" {...register("category")} />}
            </FormField>
            <FormField label="Type">
              {(c) => (
                <Select
                  {...c}
                  options={[
                    { value: "virtual", label: "Virtual" },
                    { value: "in-person", label: "In-person" },
                    { value: "personal-growth", label: "Personal Growth" },
                  ]}
                  className="h-12 bg-surface-page"
                  {...register("type")}
                />
              )}
            </FormField>
          </div>
          <div>
            <p className="mb-2 text-[13px] font-medium">Description</p>
            <Controller control={control} name="description" render={({ field }) => <RichTextEditor label="Challenge description" value={field.value} onChange={field.onChange} placeholder="Enter Description" />} />
          </div>
          <div>
            <p className="mb-2 text-[13px] font-medium">Cover image</p>
            <FileDropzone
              value={cover}
              existingUrl={challenge?.coverUrl}
              onChange={(f) => {
                setCover(f);
                setCoverUrl(f ? URL.createObjectURL(f) : challenge?.coverUrl);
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
            <p className="mb-2 text-[13px] font-medium">Challenge Goals</p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-[220px] flex-1">
                <Select aria-label="Goal type" options={GOALS.map((g) => ({ value: g.value, label: g.label }))} className="h-11 bg-surface-page" {...register("goalKind")} />
              </div>
              <input aria-label="Goal target" inputMode="numeric" className="h-11 w-16 rounded-lg border border-line bg-surface-page text-center text-sm" {...register("goalTarget")} />
              <span className="text-sm text-ink-muted">
                {GOALS.find((g) => g.value === goalKind)?.unit} in {days || "—"} days
              </span>
            </div>
            {errors.goalTarget && <p className="mt-1 text-xs text-danger">{errors.goalTarget.message}</p>}
          </div>
          <div className="space-y-3">
            <Check control={control} name="anyOrder" label="Allow members to complete in any order" />
            <Check control={control} name="oncePerDay" label="Limit to one completion per day per action" />
            <Check control={control} name="publicProgress" label="Show progress publicly on dashboard" />
          </div>
        </Section>

        <Section title="Reward">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Points" error={errors.points?.message}>
              {(c) => <input {...native(c)} inputMode="numeric" placeholder="e.g. 50" className={softField} {...register("points")} />}
            </FormField>
            <FormField label="Badge">
              {(c) => (
                <Select
                  {...c}
                  placeholder="No badge"
                  options={(badgeData?.badges ?? []).map((b) => ({ value: b.id, label: `${b.emoji} ${b.name}` }))}
                  className="h-12 bg-surface-page"
                  {...register("badgeId")}
                />
              )}
            </FormField>
          </div>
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
        </Section>
      </div>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="dark" loading={save.isPending}>
          {challenge ? "Save changes" : "Create Challenge"}
        </Button>
      </footer>
    </form>
  );
}
