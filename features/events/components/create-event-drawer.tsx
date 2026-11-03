"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Eye, Plus, Trash2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Controller, useFieldArray, useForm, type FieldPath } from "react-hook-form";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { FormField, type FieldControlProps } from "@/components/ui/form-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { zonedTimeToIso } from "@/lib/timezone";
import { useToastStore } from "@/stores/toast-store";
import { HOST } from "../data/mock";
import { useCreateEvent } from "../hooks/use-events";
import {
  basicsSchema,
  FORMAT_OPTIONS,
  KIND_OPTIONS,
  mediaSchema,
  REGISTRATION_OPTIONS,
  scheduleSchema,
  TIMEZONE_OPTIONS,
  toEventInput,
  VISIBILITY_OPTIONS,
} from "../schemas/event-form.schema";
import { MemberEventCard } from "./member-card";

const schema = z.intersection(z.intersection(basicsSchema, scheduleSchema), mediaSchema);
type Values = z.infer<typeof schema>;

const STEPS: { title: string; fields: FieldPath<Values>[] }[] = [
  { title: "Basic Details", fields: ["title", "kind", "category", "description", "format", "venue"] },
  {
    title: "Schedule & Access",
    fields: ["startDate", "startTime", "endDate", "endTime", "price", "timezone", "registration", "capacity", "visibility"],
  },
  { title: "Media & Publish", fields: ["tags", "cohosts", "moderators", "speakerDescription", "notify", "publish"] },
];

const DEFAULTS: Partial<Values> = {
  title: "",
  category: "",
  description: "",
  venue: "",
  startDate: "",
  startTime: "",
  endDate: "",
  endTime: "",
  price: "",
  timezone: "Africa/Lagos",
  registration: "open",
  capacity: "",
  visibility: "members",
  tags: "",
  cohosts: [{ name: "" }],
  moderators: [{ name: "" }],
  speakerDescription: "",
  notify: true,
  publish: "published",
};

/** FormField's control props, minus `invalid` (not a valid DOM attribute on native inputs). */
function native({ invalid, ...rest }: FieldControlProps) {
  return { ...rest, "aria-invalid": invalid || undefined };
}

const soft =
  "h-12 w-full rounded-lg border border-line bg-surface-page px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-500 focus:bg-white aria-[invalid=true]:border-danger";
const softSelect = "h-12 bg-surface-page";

export function CreateEventDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label="Create event" placement="right" className="max-w-[640px]">
      {open && <Body onClose={onClose} />}
    </Dialog>
  );
}

function Body({ onClose }: { onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const create = useCreateEvent();
  const [step, setStep] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | undefined>();

  const {
    register,
    control,
    handleSubmit,
    trigger,
    getValues,
    clearErrors,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: DEFAULTS, mode: "onTouched" });
  const cohosts = useFieldArray({ control, name: "cohosts" });
  const moderators = useFieldArray({ control, name: "moderators" });

  const next = async () => {
    if (!(await trigger(STEPS[step]!.fields, { shouldFocus: true }))) return;
    // The resolver validates the whole schema, so untouched later steps can pick up errors early.
    clearErrors(STEPS[step + 1]!.fields);
    setStep((s) => s + 1);
  };

  const submit = handleSubmit(
    (v) =>
      create.mutate(toEventInput(v, v, v, coverUrl), {
        onSuccess: (e) => {
          push({ tone: "success", title: e.status === "draft" ? "Event saved as draft" : "Event created", description: e.title });
          onClose();
        },
        onError: (err) => push({ tone: "error", title: "Couldn't create the event", description: err.message }),
      }),
    // Jump back to the first step that still has a problem.
    (errs) => {
      const bad = STEPS.findIndex((s) => s.fields.some((f) => f.split(".")[0]! in errs));
      if (bad >= 0) {
        setPreviewing(false);
        setStep(bad);
      }
    }
  );

  const previewEvent = () => {
    const v = getValues();
    let startsAt = "";
    try {
      if (v.startDate && v.startTime) startsAt = zonedTimeToIso(v.startDate, v.startTime, v.timezone);
    } catch {
      startsAt = "";
    }
    return {
      title: v.title,
      category: v.category,
      ...(coverUrl ? { coverUrl } : {}),
      startsAt,
      format: v.format ?? "virtual",
      venue: v.venue,
      price: Number(v.price) || 0,
      capacity: Number(v.capacity) || 0,
      registrations: 0,
      cohosts: v.cohosts.map((c) => c.name).filter(Boolean),
      host: HOST,
    };
  };

  const last = step === STEPS.length - 1;

  return (
    <form
      // The form never submits by itself: only the Create Event button creates the event.
      // Enter inside a field on steps 1–2 means "continue"; on step 3 it does nothing.
      onSubmit={(e) => {
        e.preventDefault();
        if (!last) void next();
      }}
      noValidate
      className="flex h-full min-h-0 flex-col"
    >
      <header className="flex items-center gap-3 border-b border-line px-6 py-6">
        {step > 0 && (
          <button
            type="button"
            aria-label={previewing ? "Back to editing" : "Previous step"}
            onClick={() => (previewing ? setPreviewing(false) : setStep((s) => s - 1))}
            className="flex size-8 items-center justify-center rounded-md hover:bg-black/5"
          >
            <ArrowLeft className="size-5" />
          </button>
        )}
        <h2 className="mr-auto text-2xl font-medium">Create Event</h2>
        {last && !previewing && (
          <button
            type="button"
            onClick={() => setPreviewing(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 text-sm font-medium hover:bg-surface-page"
          >
            <Eye className="size-4" aria-hidden /> Preview
          </button>
        )}
        {last && previewing && (
          <div className="flex rounded-lg bg-brand-50 p-1" role="group" aria-label="Edit or preview">
            <button
              type="button"
              aria-pressed={!previewing}
              onClick={() => setPreviewing(false)}
              className={cn("h-9 rounded-md px-3 text-sm font-medium", !previewing ? "bg-white shadow-sm" : "text-ink-muted")}
            >
              Edit
            </button>
            <button
              type="button"
              aria-pressed={previewing}
              onClick={() => setPreviewing(true)}
              className={cn("inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium", previewing ? "bg-white shadow-sm" : "text-ink-muted")}
            >
              <Eye className="size-4" aria-hidden /> Preview
            </button>
          </div>
        )}
        {step === 0 && (
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-9 items-center justify-center rounded-md hover:bg-black/5">
            <X className="size-6" />
          </button>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        {previewing ? (
          <div className="pt-12">
            <p className="mb-5 text-center text-lg font-medium uppercase">How members will see this event</p>
            <MemberEventCard event={previewEvent()} />
          </div>
        ) : (
          <section className={cn("space-y-5", last ? "py-2" : "rounded-2xl border border-line p-6")}>
            <h3 className="text-xl font-medium">{STEPS[step]!.title}</h3>

            <div className={cn("space-y-5", step !== 0 && "hidden")}>
              <FormField label="Event Title" required error={errors.title?.message}>
                {(c) => <input {...native(c)} className={soft} {...register("title")} />}
              </FormField>
              <FormField label="Event Type" error={errors.kind?.message}>
                {(c) => <Select {...c} placeholder="Select" options={KIND_OPTIONS} className={softSelect} {...register("kind")} />}
              </FormField>
              <FormField label="Category" required error={errors.category?.message}>
                {(c) => <input {...native(c)} placeholder="e.g. Finance" className={soft} {...register("category")} />}
              </FormField>
              <Field label="Event Description">
                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <RichTextEditor label="Event description" value={field.value} onChange={field.onChange} placeholder="Enter Description" />
                  )}
                />
              </Field>
              <FormField label="Format" error={errors.format?.message}>
                {(c) => <Select {...c} placeholder="Select" options={FORMAT_OPTIONS} className={softSelect} {...register("format")} />}
              </FormField>
              <FormField label="Venue / Platform link" error={errors.venue?.message} hint="Address for in-person events, or an https meeting link.">
                {(c) => <input {...native(c)} className={soft} {...register("venue")} />}
              </FormField>
            </div>

            <div className={cn("space-y-5", step !== 1 && "hidden")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Start Date" error={errors.startDate?.message}>
                  {(c) => <input {...native(c)} type="date" className={soft} {...register("startDate")} />}
                </FormField>
                <FormField label="Start Time" error={errors.startTime?.message}>
                  {(c) => <input {...native(c)} type="time" className={soft} {...register("startTime")} />}
                </FormField>
                <FormField label="End Date" error={errors.endDate?.message}>
                  {(c) => <input {...native(c)} type="date" className={soft} {...register("endDate")} />}
                </FormField>
                <FormField label="End Time" error={errors.endTime?.message}>
                  {(c) => <input {...native(c)} type="time" className={soft} {...register("endTime")} />}
                </FormField>
              </div>
              <FormField label="Ticket price (₦)" error={errors.price?.message} hint="Leave blank for a free event.">
                {(c) => <input {...native(c)} inputMode="numeric" placeholder="0" className={soft} {...register("price")} />}
              </FormField>
              <FormField label="Timezone">
                {(c) => <Select {...c} options={TIMEZONE_OPTIONS} className={softSelect} {...register("timezone")} />}
              </FormField>
              <FormField label="Registration">
                {(c) => <Select {...c} options={REGISTRATION_OPTIONS} className={softSelect} {...register("registration")} />}
              </FormField>
              <FormField label="Capacity" error={errors.capacity?.message}>
                {(c) => <input {...native(c)} type="number" min={1} placeholder="e.g. 200" className={soft} {...register("capacity")} />}
              </FormField>
              <FormField label="Visibility">
                {(c) => <Select {...c} options={VISIBILITY_OPTIONS} className={softSelect} {...register("visibility")} />}
              </FormField>
            </div>

            <div className={cn("space-y-5", step !== 2 && "hidden")}>
              <Field label="Cover image">
                <FileDropzone
                  value={cover}
                  onChange={(f) => {
                    setCover(f);
                    setCoverUrl(f ? URL.createObjectURL(f) : undefined);
                  }}
                  accept={["image/png", "image/jpeg"]}
                  title="Drop Your Files or"
                  hint="Max Upload Size 800x800px. PNG / JPEG file, Maximum Upload size 5MB"
                  boxClassName="h-36 w-full border-line bg-surface-page"
                  inlineBrowse
                />
              </Field>
              <FormField label="Tags / Topics">
                {(c) => <input {...native(c)} placeholder="Separate with commas, e.g. Finance, Investing" className={soft} {...register("tags")} />}
              </FormField>
              <Field label="Co-hosts / Speakers">
                <div className="space-y-2">
                  {cohosts.fields.map((f, i) => (
                    <div key={f.id} className="flex gap-2">
                      <input aria-label={`Co-host ${i + 1}`} placeholder="Name or organisation" className={soft} {...register(`cohosts.${i}.name`)} />
                      {cohosts.fields.length > 1 && (
                        <button type="button" aria-label={`Remove co-host ${i + 1}`} onClick={() => cohosts.remove(i)} className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-surface-page">
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" onClick={() => cohosts.append({ name: "" })} className="ml-auto flex items-center gap-1 text-sm font-medium text-danger">
                    <Plus className="size-4" aria-hidden /> Add More
                  </button>
                </div>
              </Field>
              <Field label="Moderators">
                <div className="space-y-2">
                  {moderators.fields.map((f, i) => (
                    <div key={f.id} className="flex gap-2">
                      <input aria-label={`Moderator ${i + 1}`} placeholder="Name" className={soft} {...register(`moderators.${i}.name`)} />
                      {moderators.fields.length > 1 && (
                        <button type="button" aria-label={`Remove moderator ${i + 1}`} onClick={() => moderators.remove(i)} className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-surface-page">
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" onClick={() => moderators.append({ name: "" })} className="ml-auto flex items-center gap-1 text-sm font-medium text-danger">
                    <Plus className="size-4" aria-hidden /> Add More
                  </button>
                </div>
              </Field>
              <Field label="Speaker Description">
                <Controller
                  control={control}
                  name="speakerDescription"
                  render={({ field }) => (
                    <RichTextEditor label="Speaker description" value={field.value} onChange={field.onChange} placeholder="Enter Description" contentClassName="min-h-[80px]" />
                  )}
                />
              </Field>
              <div className="border-t border-line pt-5">
                <h4 className="text-lg font-medium">Additional Settings</h4>
                <label className="mt-4 flex items-center justify-between gap-4 text-sm font-medium">
                  Notification Settings
                  <Controller
                    control={control}
                    name="notify"
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                        className="h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6"
                      />
                    )}
                  />
                </label>
              </div>
              <FormField label="Publish Status">
                {(c) => (
                  <Select
                    {...c}
                    options={[
                      { value: "published", label: "Publish now" },
                      { value: "draft", label: "Save as draft" },
                    ]}
                    className={softSelect}
                    {...register("publish")}
                  />
                )}
              </FormField>
            </div>
          </section>
        )}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-line px-6 py-5">
        <button type="button" onClick={onClose} className="h-11 rounded-lg border border-line px-4 text-sm hover:bg-surface-page">
          Cancel
        </button>
        <div className={cn("flex items-center gap-1.5", previewing && "invisible")} aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s.title} className={cn("h-2 rounded-full transition-all", i === step ? "w-9 bg-ink" : "w-2 bg-ink-subtle/50")} />
          ))}
        </div>
        {last ? (
          // Its own key so React never reuses the Continue button's DOM node for it: a reused node
          // turns into this button mid-click, and that click would create the event.
          <button key="create" type="button" onClick={() => void submit()} disabled={create.isPending} className="h-11 rounded-lg bg-ink px-5 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-60">
            {create.isPending ? "Creating…" : "Create Event"}
          </button>
        ) : (
          <button key="continue" type="button" onClick={next} className="h-11 rounded-lg bg-ink px-5 text-sm font-medium text-white hover:bg-ink/90">
            Continue
          </button>
        )}
      </footer>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium text-ink">{label}</p>
      {children}
    </div>
  );
}
