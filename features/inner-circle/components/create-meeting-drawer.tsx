"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, X } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { FormField, type FieldControlProps } from "@/components/ui/form-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { zonedTimeToIso } from "@/lib/timezone";
import { useToastStore } from "@/stores/toast-store";
import { MEETING_CATEGORIES } from "../data/mock";
import { useCreateMeeting, useMeetingById, useUpdateMeeting } from "../hooks/use-inner-circle";
import type { Meeting, MeetingFormat } from "../types";

const TZ = "Africa/Lagos";
const FORMATS: { value: MeetingFormat; label: string }[] = [
  { value: "video", label: "Video session" },
  { value: "audio", label: "Audio only" },
  { value: "in_person", label: "In person" },
];

const makeSchema = (editing: boolean) => z
  .object({
    title: z.string().trim().min(3, "Add a title (at least 3 characters)").max(80, "Keep the title under 80 characters"),
    category: z.string().min(1, "Choose a category"),
    description: z.string(),
    format: z.string().min(1, "Choose a format"),
    notifyOn: z.boolean(),
    reminder: z.boolean(),
    recordOn: z.boolean(),
    record: z.boolean(),
    publish: z.enum(["published", "draft"]),
    date: z.string().min(1, "Pick a date"),
    start: z.string().min(1, "Pick a start time"),
    end: z.string().min(1, "Pick an end time"),
  })
  .refine((v) => !v.start || !v.end || v.end > v.start, { path: ["end"], message: "End must be after the start" })
  .refine(
    // A live session being edited only needs to end in the future.
    (v) => !v.date || !v[editing ? "end" : "start"] || new Date(zonedTimeToIso(v.date, v[editing ? "end" : "start"], TZ)).getTime() > Date.now(),
    { path: ["date"], message: editing ? "It has to end in the future" : "Pick a time in the future" }
  );
type Values = z.infer<ReturnType<typeof makeSchema>>;

const STEPS: { title: string; fields: FieldPath<Values>[] }[] = [
  { title: "Meeting Details", fields: ["title", "category", "description", "format", "publish"] },
  { title: "Date & Time", fields: ["date", "start", "end"] },
  { title: "Review", fields: [] },
];

const DEFAULTS: Values = {
  title: "",
  category: "",
  description: "",
  format: "",
  notifyOn: true,
  reminder: true,
  recordOn: true,
  record: true,
  publish: "published",
  date: "",
  start: "",
  end: "",
};

const soft =
  "h-12 w-full rounded-lg border border-line bg-surface-page px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-500 focus:bg-white aria-[invalid=true]:border-danger";

function native({ invalid, ...rest }: FieldControlProps) {
  return { ...rest, "aria-invalid": invalid || undefined };
}

const stripHtml = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const lagosDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const lagosTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ });

const fromMeeting = (m: Meeting): Values => ({
  title: m.title,
  category: m.category,
  description: m.description,
  format: m.format,
  notifyOn: m.notify,
  reminder: m.notify,
  recordOn: m.record,
  record: m.record,
  publish: m.published ? "published" : "draft",
  date: lagosDate(m.startsAt),
  start: lagosTime(m.startsAt),
  end: lagosTime(m.endsAt),
});

/** Creates a meeting, or edits one when `meetingId` is set ("Edit Meeting"). */
export function CreateMeetingDrawer({ open, onClose, meetingId = null }: { open: boolean; onClose: () => void; meetingId?: string | null }) {
  const { data: meeting } = useMeetingById(open ? meetingId : null);
  return (
    <Dialog open={open} onClose={onClose} label={meetingId ? "Edit meeting" : "Create meeting"} placement="right" className="max-w-[640px]">
      {open && (!meetingId || meeting) && <Body key={meetingId ?? "new"} meeting={meetingId ? meeting : undefined} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ onClose, meeting }: { onClose: () => void; meeting?: Meeting }) {
  const [step, setStep] = useState(0);
  const create = useCreateMeeting();
  const update = useUpdateMeeting();
  const toast = useToastStore((s) => s.push);
  const editing = Boolean(meeting);
  const { register, control, trigger, handleSubmit, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(makeSchema(editing)),
    defaultValues: meeting ? fromMeeting(meeting) : DEFAULTS,
    mode: "onTouched",
  });
  const v = useWatch({ control });
  const last = step === STEPS.length - 1;

  const next = async () => {
    if (!(await trigger(STEPS[step]!.fields, { shouldFocus: true }))) return;
    setStep((s) => s + 1);
  };

  const submit = handleSubmit(
    (values) => {
      const input = {
        title: values.title.trim(),
        category: values.category,
        description: values.description,
        format: values.format as MeetingFormat,
        startsAt: zonedTimeToIso(values.date, values.start, TZ),
        endsAt: zonedTimeToIso(values.date, values.end, TZ),
        notify: values.notifyOn && values.reminder,
        record: values.recordOn && values.record,
        published: values.publish === "published",
      };
      if (meeting)
        return update.mutate(
          { id: meeting.id, input },
          {
            onSuccess: () => {
              toast({ tone: "success", title: "Meeting updated", description: values.notifyOn ? "Members who set a reminder are told about the change." : undefined });
              onClose();
            },
            onError: () => toast({ tone: "error", title: "Couldn’t save the meeting", description: "Please try again." }),
          }
        );
      create.mutate(input, {
        onSuccess: () => {
          toast({
            tone: "success",
            title: values.publish === "published" ? "Meeting scheduled" : "Meeting saved as draft",
            description:
              values.publish === "published" && values.notifyOn && values.reminder
                ? "Inner Circle members will get a reminder before it starts."
                : undefined,
          });
          onClose();
        },
        onError: () => toast({ tone: "error", title: "Couldn’t create the meeting", description: "Please try again." }),
      });
    },
    // Jump back to the first step with a problem.
    (errs) => {
      const bad = STEPS.findIndex((s) => s.fields.some((f) => f in errs));
      if (bad >= 0) setStep(bad);
    }
  );

  return (
    <form className="flex h-full flex-col" onSubmit={(e) => { e.preventDefault(); if (last) void submit(); else void next(); }} noValidate>
      <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-5">
        <div className="flex items-center gap-2">
          {step > 0 && (
            <button type="button" onClick={() => setStep((s) => s - 1)} aria-label="Previous step" className="rounded-md p-1 hover:bg-black/5">
              <ArrowLeft className="size-5" aria-hidden />
            </button>
          )}
          <h2 className="font-heading text-xl font-medium">{editing ? "Edit Meeting" : "Create Meeting"}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="space-y-5 rounded-card border border-line p-5">
          <h3 className="text-lg font-medium">{STEPS[step]!.title}</h3>

          <div className={cn("space-y-5", step !== 0 && "hidden")}>
            <FormField label="Title" required error={errors.title?.message}>
              {(f) => <input {...native(f)} className={soft} {...register("title")} />}
            </FormField>
            <FormField label="Session Category" required error={errors.category?.message}>
              {(f) => (
                <Select {...f} className="h-12 bg-surface-page" placeholder="Select" options={MEETING_CATEGORIES.map((c) => ({ value: c, label: c }))} {...register("category")} />
              )}
            </FormField>
            <div className="space-y-2">
              <p className="text-[13px] font-medium">Event Description</p>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <RichTextEditor label="Event description" value={field.value} onChange={field.onChange} placeholder="Enter Description" />
                )}
              />
            </div>
            <FormField label="Format" required error={errors.format?.message}>
              {(f) => <Select {...f} className="h-12 bg-surface-page" placeholder="Select" options={FORMATS} {...register("format")} />}
            </FormField>

            <div className="space-y-4 pt-2">
              <h4 className="text-lg font-medium">Additional Settings</h4>
              <ToggleBlock
                title="Notification Settings"
                on={v.notifyOn ?? true}
                onToggle={(on) => setValue("notifyOn", on)}
                checked={v.reminder ?? true}
                onCheck={(c) => setValue("reminder", c)}
                label="Send Reminder to all Inner Circle Members"
                hint="Members will receive a notification before the session."
              />
              <ToggleBlock
                title="Allow Recording"
                on={v.recordOn ?? true}
                onToggle={(on) => setValue("recordOn", on)}
                checked={v.record ?? true}
                onCheck={(c) => setValue("record", c)}
                label="Record this session"
                hint="Recording will be shared with members after this session"
              />
              <FormField label="Publish Status">
                {(f) => (
                  <Select
                    {...f}
                    className="h-12 bg-surface-page"
                    options={[
                      { value: "published", label: "Publish — visible to Inner Circle members" },
                      { value: "draft", label: "Draft — only admins can see it" },
                    ]}
                    {...register("publish")}
                  />
                )}
              </FormField>
            </div>
          </div>

          <div className={cn("space-y-5", step !== 1 && "hidden")}>
            <FormField label="Date" required error={errors.date?.message}>
              {(f) => <input type="date" {...native(f)} className={soft} {...register("date")} />}
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Start time" required error={errors.start?.message}>
                {(f) => <input type="time" {...native(f)} className={soft} {...register("start")} />}
              </FormField>
              <FormField label="End time" required error={errors.end?.message}>
                {(f) => <input type="time" {...native(f)} className={soft} {...register("end")} />}
              </FormField>
            </div>
            <p className="text-xs text-ink-muted">Times are West Africa Time (WAT, UTC+1).</p>
          </div>

          {last && (
            <dl className="divide-y divide-line rounded-lg bg-surface-page px-4 text-sm">
              {[
                ["Title", v.title],
                ["Category", v.category],
                ["Format", FORMATS.find((x) => x.value === v.format)?.label],
                ["When", v.date && v.start && v.end ? `${new Date(`${v.date}T00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })} • ${v.start}–${v.end} WAT` : "—"],
                ["Reminder", v.notifyOn && v.reminder ? "Sent to all Inner Circle members" : "Off"],
                ["Recording", v.recordOn && v.record ? "Recorded and shared after" : "Off"],
                ["Status", v.publish === "published" ? "Published" : "Draft"],
                ["Description", stripHtml(v.description ?? "") || "—"],
              ].map(([k, val]) => (
                <div key={k} className="flex justify-between gap-6 py-3">
                  <dt className="shrink-0 text-ink-muted">{k}</dt>
                  <dd className="line-clamp-3 text-right text-ink">{val || "—"}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-5">
        <Button variant="outline" size="lg" onClick={onClose}>
          Cancel
        </Button>
        <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s.title} className={cn("h-2 rounded-full transition-all", i === step ? "w-7 bg-ink" : "w-2 bg-ink-subtle/50")} />
          ))}
        </div>
        <Button type="submit" variant="dark" size="lg" loading={create.isPending || update.isPending}>
          {last ? (editing ? "Save changes" : "Create meeting") : "Continue"}
        </Button>
      </div>
    </form>
  );
}

function ToggleBlock({
  title,
  on,
  onToggle,
  checked,
  onCheck,
  label,
  hint,
}: {
  title: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  checked: boolean;
  onCheck: (checked: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <div className="space-y-3">
      <label className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{title}</span>
        <Switch checked={on} onChange={(e) => onToggle(e.target.checked)} className="h-6 w-11 [&>span:last-child]:size-5 [&>span:last-child]:peer-checked:translate-x-5" />
      </label>
      <label className={cn("flex items-start gap-3", !on && "opacity-50")}>
        <Checkbox checked={checked && on} disabled={!on} onChange={(e) => onCheck(e.target.checked)} className="mt-0.5" />
        <span>
          <span className="block text-sm text-ink">{label}</span>
          <span className="block text-xs text-ink-muted">{hint}</span>
        </span>
      </label>
    </div>
  );
}
