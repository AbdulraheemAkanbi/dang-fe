"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { FormField, type FieldControlProps } from "@/components/ui/form-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useSendMessage } from "../hooks/use-members";
import type { Member } from "../types";

const CHANNELS = [
  { value: "in-app", label: "In-app" },
  { value: "email", label: "Email" },
  { value: "both", label: "Both" },
] as const;

function templates(first: string) {
  return {
    "check-in": {
      label: "Friendly check-in",
      subject: "Checking in from DANG",
      body: `<p>Hi ${first},</p><p>I wanted to check in and see how your DANG experience is going. Please let us know if there is anything we can help with.</p><p>Warmly,<br>The DANG Team</p>`,
    },
    payment: {
      label: "Payment reminder",
      subject: "Your DANG membership payment",
      body: `<p>Hi ${first},</p><p>We couldn't process your latest membership payment. Please update your card in the app to keep your access uninterrupted.</p><p>Thank you,<br>The DANG Team</p>`,
    },
    welcome: {
      label: "Welcome",
      subject: "Welcome to DANG 💜",
      body: `<p>Hi ${first},</p><p>Welcome to the community! Start by introducing yourself in #general and joining a space that fits your goals.</p><p>See you inside,<br>The DANG Team</p>`,
    },
  } as const;
}
type TemplateId = keyof ReturnType<typeof templates>;

const schema = z.object({
  channel: z.enum(["in-app", "email", "both"]),
  subject: z.string().trim().min(3, "Add a subject"),
  body: z
    .string()
    .refine(
      (v) => v.replace(/<[^>]+>/g, "").trim().length > 0,
      "Write a message",
    ),
});
type Values = z.infer<typeof schema>;

const MAX_BYTES = 5 * 1024 * 1024;

export function MessageDrawer({
  member,
  onClose,
}: {
  member: Pick<Member, "id" | "name" | "email" | "avatarUrl"> | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={Boolean(member)}
      onClose={onClose}
      label="Send a message"
      placement="right"
      className="max-w-[600px]"
    >
      {member && <Body member={member} onClose={onClose} />}
    </Dialog>
  );
}

function native({ invalid, ...rest }: FieldControlProps) {
  return { ...rest, "aria-invalid": invalid || undefined };
}

function Body({
  member,
  onClose,
}: {
  member: Pick<Member, "id" | "name" | "email" | "avatarUrl">;
  onClose: () => void;
}) {
  const push = useToastStore((s) => s.push);
  const send = useSendMessage();
  const first = member.name.split(" ")[0] ?? member.name;
  const t = templates(first);
  const [template, setTemplate] = useState<TemplateId | "">("");
  const [editorKey, setEditorKey] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { channel: "both", subject: "", body: "" },
  });

  const applyTemplate = (id: TemplateId | "") => {
    setTemplate(id);
    if (!id) return;
    setValue("subject", t[id].subject, { shouldValidate: true });
    setValue("body", t[id].body, { shouldValidate: true });
    setEditorKey((k) => k + 1); // the editor only reads `value` on mount
  };

  const submit = handleSubmit((v) =>
    send.mutate(
      { id: member.id, input: { ...v, ...(file ? { attachment: file } : {}) } },
      {
        onSuccess: () => {
          push({ tone: "success", title: `Message sent to ${first}` });
          onClose();
        },
        onError: () =>
          push({ tone: "error", title: "Couldn't send the message" }),
      },
    ),
  );

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <h2 className="text-xl font-medium">Send a Message</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Send a direct administrative message to this member.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="rounded-md p-1 hover:bg-black/5"
        >
          <X className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div className="flex items-center gap-4 rounded-xl border border-line p-4">
          <Avatar
            name={member.name}
            src={member.avatarUrl}
            className="size-14"
          />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-medium">{member.name}</p>
            <p className="truncate text-sm text-ink-muted">{member.email}</p>
          </div>
          <span className="rounded-md bg-brand-50 px-2 py-1 text-[11px] text-brand-500">
            Usually replies within a day
          </span>
        </div>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium">
            Delivery Channel
          </legend>
          <Controller
            control={control}
            name="channel"
            render={({ field }) => (
              <div
                role="radiogroup"
                className="grid grid-cols-3 rounded-lg bg-surface-page p-1"
              >
                {CHANNELS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={field.value === c.value}
                    onClick={() => field.onChange(c.value)}
                    className={cn(
                      "h-10 rounded-md text-sm",
                      field.value === c.value
                        ? "bg-white font-medium shadow-sm"
                        : "text-ink-muted",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          />
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Message Template">
            {(c) => (
              <Select
                {...c}
                placeholder="Select"
                options={(Object.keys(t) as TemplateId[]).map((id) => ({
                  value: id,
                  label: t[id].label,
                }))}
                value={template}
                onChange={(e) =>
                  applyTemplate(e.target.value as TemplateId | "")
                }
                className="bg-surface-page"
              />
            )}
          </FormField>
          <FormField label="Subject" error={errors.subject?.message}>
            {(c) => (
              <input
                {...native(c)}
                placeholder="Checking in from DANG"
                className="h-11 w-full rounded-lg border border-line bg-surface-page px-3 text-sm aria-[invalid=true]:border-danger"
                {...register("subject")}
              />
            )}
          </FormField>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-medium">Message</p>
          <Controller
            control={control}
            name="body"
            render={({ field }) => (
              <RichTextEditor
                key={editorKey}
                label="Message"
                value={field.value}
                onChange={field.onChange}
                invalid={Boolean(errors.body)}
                placeholder={`Hi ${first},`}
              />
            )}
          />
          {errors.body && (
            <p className="mt-1 text-xs text-danger">{errors.body.message}</p>
          )}
        </div>

        <div>
          <p className="mb-2 text-[13px] font-medium">Attach a file</p>
          <FileDropzone
            value={file}
            onChange={(f) => {
              if (f && f.size > MAX_BYTES) {
                setFileError("Files must be 5MB or smaller");
                return;
              }
              setFileError(undefined);
              setFile(f);
            }}
            accept={["image/png", "image/jpeg", "application/pdf"]}
            title="Drop your file or browse"
            hint="PNG, JPEG or PDF · up to 5MB"
            error={fileError}
            boxClassName="h-32 w-full bg-surface-page"
          />
          {file && (
            <p className="mt-2 text-xs text-ink-muted">Attached: {file.name}</p>
          )}
        </div>
      </div>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="dark" loading={send.isPending}>
          Send Message
        </Button>
      </footer>
    </form>
  );
}
