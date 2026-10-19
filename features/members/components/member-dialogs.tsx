"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToastStore } from "@/stores/toast-store";
import { PLANS } from "../data/mock";
import { useCreateMember, useImportMembers } from "../hooks/use-members";
import type { NewMemberInput, PlanId } from "../types";

const PLAN_OPTIONS = (Object.keys(PLANS) as PlanId[]).map((id) => ({ value: id, label: PLANS[id].name }));

const addSchema = z.object({
  name: z.string().trim().min(2, "Enter the member's full name"),
  email: z.string().trim().email("Enter a valid email address"),
  plan: z.enum(["free", "baby", "boss", "leader"]),
});
type AddValues = z.infer<typeof addSchema>;

export function AddMemberDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label="Add member" placement="center" className="max-w-lg">
      {open && <AddBody onClose={onClose} />}
    </Dialog>
  );
}

function AddBody({ onClose }: { onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const create = useCreateMember();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddValues>({ resolver: zodResolver(addSchema), defaultValues: { name: "", email: "", plan: "baby" } });

  const submit = handleSubmit((v) => {
    setServerError(null);
    create.mutate(v, {
      onSuccess: (m) => {
        push({ tone: "success", title: "Member added", description: `An invite was sent to ${m.email}.` });
        onClose();
      },
      onError: (e) => setServerError(e.message),
    });
  });

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader title="Add Member" description="They'll get an email invite to set up their DANG account." onClose={onClose} />
      <div className="space-y-4 px-6 py-5">
        <FormField label="Full name" required error={errors.name?.message}>
          {(c) => <Input {...c} autoFocus {...register("name")} />}
        </FormField>
        <FormField label="Email address" required error={errors.email?.message}>
          {(c) => <Input {...c} type="email" {...register("email")} />}
        </FormField>
        <FormField label="Plan">
          {(c) => <Select {...c} options={PLAN_OPTIONS} {...register("plan")} />}
        </FormField>
        {serverError && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {serverError}
          </p>
        )}
      </div>
      <footer className="flex justify-end gap-3 border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="dark" loading={create.isPending}>
          Add Member
        </Button>
      </footer>
    </form>
  );
}

const PLAN_BY_NAME: Record<string, PlanId> = { free: "free", "dang baby": "baby", baby: "baby", "dang boss": "boss", boss: "boss", "dang leader": "leader", leader: "leader" };

/** Minimal CSV reader for `name,email,plan` files (quoted cells supported). */
export function parseMembersCsv(text: string): { rows: NewMemberInput[]; errors: string[] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const split = (line: string) => (line.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? []).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replaceAll('""', '"').trim());
  const header = split(lines[0] ?? "").map((h) => h.toLowerCase());
  const idx = { name: header.indexOf("name"), email: header.indexOf("email"), plan: header.indexOf("plan") };
  if (idx.name < 0 || idx.email < 0) return { rows: [], errors: ["The first row must include name and email columns."] };
  const rows: NewMemberInput[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, i) => {
    const cells = split(line);
    const name = cells[idx.name] ?? "";
    const email = cells[idx.email] ?? "";
    const plan = PLAN_BY_NAME[(cells[idx.plan] ?? "baby").toLowerCase()] ?? "baby";
    if (!name || !z.string().email().safeParse(email).success) errors.push(`Row ${i + 2}: missing name or invalid email`);
    else rows.push({ name, email, plan });
  });
  return { rows, errors };
}

export function ImportMembersDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} label="Import members" placement="center" className="max-w-lg">
      {open && <ImportBody onClose={onClose} />}
    </Dialog>
  );
}

function ImportBody({ onClose }: { onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const run = useImportMembers();
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ReturnType<typeof parseMembersCsv> | null>(null);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setParsed(parseMembersCsv(await f.text()));
  };

  return (
    <div>
      <DialogHeader title="Import Members" description="Upload a CSV with name, email and (optional) plan columns." onClose={onClose} />
      <div className="space-y-4 px-6 py-5">
        {!file ? (
          <label className="flex h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 bg-surface-page text-center text-sm hover:border-brand-500">
            <FileText className="size-6 text-brand-500" aria-hidden />
            <span className="font-medium">Choose a CSV file</span>
            <span className="text-xs text-ink-subtle">name,email,plan — e.g. Ada Obi,ada@example.com,DANG Baby</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
          </label>
        ) : (
          <div className="flex items-center gap-3 rounded-lg border border-line p-3 text-sm">
            <FileText className="size-5 text-brand-500" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <button type="button" aria-label="Remove file" onClick={() => { setFile(null); setParsed(null); }} className="rounded p-1 hover:bg-black/5">
              <X className="size-4" />
            </button>
          </div>
        )}
        {parsed && (
          <div className="text-sm">
            <p className="text-ink">
              <b>{parsed.rows.length}</b> member{parsed.rows.length === 1 ? "" : "s"} ready to import
            </p>
            {parsed.errors.length > 0 && (
              <ul className="mt-2 max-h-28 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-danger">
                {parsed.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <footer className="flex justify-end gap-3 border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="dark"
          disabled={!parsed?.rows.length}
          loading={run.isPending}
          onClick={() =>
            parsed &&
            run.mutate(parsed.rows, {
              onSuccess: (r) => {
                push({ tone: "success", title: `Imported ${r.added} member${r.added === 1 ? "" : "s"}`, description: r.skipped ? `${r.skipped} skipped (already members)` : undefined });
                onClose();
              },
              onError: () => push({ tone: "error", title: "Import failed" }),
            })
          }
        >
          Import
        </Button>
      </footer>
    </div>
  );
}
