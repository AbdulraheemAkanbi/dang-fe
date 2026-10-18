"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { FormField, type FieldControlProps } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import { zonedTimeToIso } from "@/lib/timezone";
import { useToastStore } from "@/stores/toast-store";
import { useCreateEvent } from "../hooks/use-events";
import { EVENT_TZ, FORMAT_OPTIONS, quickDraft } from "../schemas/event-form.schema";

const schema = z.object({
  title: z.string().trim().min(3, "Add a title (at least 3 characters)"),
  format: z.enum(["virtual", "in-person", "hybrid"], { message: "Choose a type" }),
  date: z.string().min(1, "Choose a date"),
  time: z.string().min(1, "Choose a time"),
});
type Values = z.infer<typeof schema>;

/** FormField's control props, minus `invalid` (not a valid DOM attribute on native inputs). */
function native({ invalid, ...rest }: FieldControlProps) {
  return { ...rest, "aria-invalid": invalid || undefined };
}

const soft = "h-11 w-full rounded-lg border border-line bg-surface-page px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-500 focus:bg-white aria-[invalid=true]:border-danger";

/** "Create New" from an empty calendar slot: saves a draft the admin can finish later. */
export function QuickCreateDialog({ date, onClose }: { date: string | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(date)} onClose={onClose} label="Create new event" placement="center" className="max-w-[735px]">
      {date && <Body date={date} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ date, onClose }: { date: string; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const create = useCreateEvent();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { title: "", date, time: "10:00" } });

  const submit = handleSubmit((v) =>
    create.mutate(quickDraft(v.title, v.format, zonedTimeToIso(v.date, v.time, EVENT_TZ)), {
      onSuccess: () => {
        push({ tone: "success", title: "Draft added to the calendar", description: "Finish it from All Events → Drafts." });
        onClose();
      },
      onError: () => push({ tone: "error", title: "Couldn't save the event" }),
    })
  );

  return (
    <form onSubmit={submit} noValidate>
      <header className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="text-lg">Create New</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-10 items-center justify-center rounded-full bg-surface-page hover:bg-line">
          <X className="size-5" />
        </button>
      </header>
      <div className="space-y-4 px-6 py-5">
        <FormField label="Title" error={errors.title?.message}>
          {(c) => <input {...native(c)} autoFocus placeholder="Add Title" className={soft} {...register("title")} />}
        </FormField>
        <FormField label="Type" error={errors.format?.message}>
          {(c) => <Select {...c} placeholder="Select type" options={FORMAT_OPTIONS} className="bg-surface-page" {...register("format")} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Start Date" error={errors.date?.message}>
            {(c) => <input {...native(c)} type="date" className={soft} {...register("date")} />}
          </FormField>
          <FormField label="Start Time" error={errors.time?.message}>
            {(c) => <input {...native(c)} type="time" className={soft} {...register("time")} />}
          </FormField>
        </div>
      </div>
      <footer className="flex items-center justify-between px-6 pb-6">
        <button type="button" onClick={onClose} className="h-11 rounded-full bg-surface-page px-6 font-medium hover:bg-line">
          Cancel
        </button>
        <button
          type="submit"
          disabled={create.isPending}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 font-medium text-white hover:bg-ink/90 disabled:opacity-60"
        >
          {create.isPending ? "Saving…" : "Save"} <ArrowRight className="size-4" aria-hidden />
        </button>
      </footer>
    </form>
  );
}
