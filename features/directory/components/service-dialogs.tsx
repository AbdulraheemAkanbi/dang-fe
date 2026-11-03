"use client";

import { Ban, Check, Combine, EyeOff, Folder, Pencil, Tag, Trash2 } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { SERVICE_CATEGORIES } from "../data/mock";
import { useAddService, useDeleteService, useMergeServices, useOfficialServices, useUpdateService } from "../hooks/use-directory";
import type { Service } from "../types";
import { DecisionDialog, FieldLabel } from "./shared";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const numberWord = (n: number) => WORDS[n] ?? String(n);
const capital = (s: string) => `${s[0]?.toUpperCase() ?? ""}${s.slice(1)}`;
const businesses = (n: number) => `${n} ${n === 1 ? "business" : "businesses"}`;
const CATEGORY_OPTIONS = SERVICE_CATEGORIES.map((c) => ({ value: c, label: c }));

export function AddServiceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const add = useAddService();
  const [name, setName] = useState("");
  const [category, setCategory] = useState(SERVICE_CATEGORIES[0] ?? "");
  const [error, setError] = useState("");
  const close = () => {
    setName("");
    setError("");
    onClose();
  };
  return (
    <DecisionDialog
      open={open}
      icon={<Tag className="size-5" aria-hidden />}
      tile="bg-brand-50 text-brand-500"
      title="Add an official service"
      description="It appears in the list members pick from when they build a business profile, and becomes something people can search and match on."
      confirmLabel="Add it"
      confirmDisabled={name.trim().length < 2}
      loading={add.isPending}
      onCancel={close}
      onConfirm={() =>
        add.mutate(
          { name, category },
          {
            onSuccess: (s) => {
              toast({ tone: "success", title: "Service added", description: `${s.name} · ${s.category}` });
              close();
            },
            onError: (e) => setError(e instanceof Error ? e.message : "Couldn’t add it."),
          }
        )
      }
    >
      <div>
        <FieldLabel htmlFor="svc-name">Name</FieldLabel>
        <Input
          id="svc-name"
          value={name}
          invalid={Boolean(error)}
          placeholder="e.g. Bridal makeup"
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div>
        <FieldLabel htmlFor="svc-category">Category</FieldLabel>
        <Select id="svc-category" value={category} onChange={(e) => setCategory(e.target.value)} options={CATEGORY_OPTIONS} />
      </div>
    </DecisionDialog>
  );
}

type Kind = "rename" | "move" | "mergeInto" | "retire" | "delete" | "official" | "reject" | "merge";

/** State + dialogs for acting on services; `merge` takes several selected services. */
export function useServiceActions(opts: { onMerged?: () => void } = {}) {
  const toast = useToastStore((s) => s.push);
  const update = useUpdateService();
  const merge = useMergeServices();
  const del = useDeleteService();
  const [open, setOpen] = useState<{ kind: Kind; items: Service[] } | null>(null);
  const [text, setText] = useState("");
  const [value, setValue] = useState("");
  const official = useOfficialServices(open?.kind === "mergeInto");

  const start = (kind: Kind, items: Service[]) => {
    const s = items[0];
    if (!s) return;
    setOpen({ kind, items });
    setText(kind === "rename" ? s.name : kind === "merge" ? ([...items].sort((a, b) => b.uses - a.uses)[0]?.name ?? s.name) : "");
    setValue(kind === "move" || kind === "official" ? s.category : kind === "merge" ? ([...items].sort((a, b) => b.uses - a.uses)[0]?.id ?? s.id) : "");
  };
  const close = () => setOpen(null);
  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." });
  const ok = (title: string, description?: string) => {
    close();
    toast({ tone: "success", title, description });
  };

  const items = open?.items ?? [];
  const s = items[0];
  const k = open?.kind;
  const total = items.reduce((n, x) => n + x.uses, 0);
  const targets = (official.data ?? []).filter((x) => x.id !== s?.id);
  const target = targets.find((x) => x.id === value);
  const keep = items.find((x) => x.id === value);

  const dialogs = s ? (
    <>
      <DecisionDialog
        open={k === "rename"}
        icon={<Pencil className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={`Rename ${s.name}`}
        description={`The new name shows on the ${businesses(s.uses)} that use it, and in the list members pick from.`}
        confirmLabel="Rename"
        confirmDisabled={text.trim().length < 2 || text.trim() === s.name}
        loading={update.isPending}
        onCancel={close}
        onConfirm={() => update.mutate({ id: s.id, name: text }, { onSuccess: (n) => ok("Renamed", `${s.name} is now ${n.name}`), onError: fail })}
      >
        <div>
          <FieldLabel htmlFor="svc-rename">Name</FieldLabel>
          <Input id="svc-rename" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={k === "move"}
        icon={<Folder className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={`Move ${s.name}`}
        description="Categories group services in the picker and in the Category filter. Businesses using it are not affected."
        confirmLabel="Move it"
        confirmDisabled={value === s.category}
        loading={update.isPending}
        onCancel={close}
        onConfirm={() => update.mutate({ id: s.id, category: value }, { onSuccess: () => ok("Moved", `${s.name} is now under ${value}`), onError: fail })}
      >
        <div>
          <FieldLabel htmlFor="svc-move">Category</FieldLabel>
          <Select id="svc-move" value={value} onChange={(e) => setValue(e.target.value)} options={CATEGORY_OPTIONS} />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={k === "mergeInto"}
        icon={<Combine className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={`Merge ${s.name} into another service`}
        description={`The ${businesses(s.uses)} using ${s.name} move onto the service you pick, and ${s.name} disappears from the list. Their profiles update by themselves.`}
        confirmLabel={target ? `Merge into ${target.name}` : "Merge"}
        confirmDisabled={!target}
        loading={merge.isPending}
        onCancel={close}
        onConfirm={() =>
          target &&
          merge.mutate(
            { ids: [s.id, target.id], keepId: target.id, name: target.name },
            { onSuccess: (r) => ok("Merged", `${capital(businesses(r.moved))} moved onto ${r.service.name}`), onError: fail }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="svc-into">Official service</FieldLabel>
          <Select
            id="svc-into"
            value={value}
            placeholder={official.isPending ? "Loading…" : "Pick a service"}
            onChange={(e) => setValue(e.target.value)}
            options={targets.map((x) => ({ value: x.id, label: `${x.name} · ${x.category}` }))}
          />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={k === "retire"}
        icon={<EyeOff className="size-5" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title={`Retire ${s.name}?`}
        description={`Members can no longer pick it. The ${businesses(s.uses)} that already use it keep it on their profile until they edit it.`}
        confirmLabel="Retire it"
        loading={update.isPending}
        onCancel={close}
        onConfirm={() => update.mutate({ id: s.id, status: "retired" }, { onSuccess: () => ok("Retired", `${s.name} is no longer in the list`), onError: fail })}
      />

      <DecisionDialog
        open={k === "delete"}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Delete ${s.name}?`}
        description={s.uses ? `It comes off the ${businesses(s.uses)} that use it, and they drop out of search for it. Merge it instead if another service means the same thing.` : "Nobody uses it, so nothing else changes."}
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={del.isPending}
        onCancel={close}
        onConfirm={() => del.mutate(s.id, { onSuccess: () => ok("Service deleted", s.name), onError: fail })}
      />

      <DecisionDialog
        open={k === "official"}
        icon={<Check className="size-5" aria-hidden />}
        tile="bg-success-soft text-success"
        title={`Make ${s.name} official?`}
        description="It joins the list every member picks from, and becomes something people can search and match on."
        confirmLabel="Make it official"
        loading={update.isPending}
        onCancel={close}
        onConfirm={() => update.mutate({ id: s.id, status: "official", category: value }, { onSuccess: () => ok("Now official", `${s.name} · ${value}`), onError: fail })}
      >
        <div>
          <FieldLabel htmlFor="svc-official">Category</FieldLabel>
          <Select id="svc-official" value={value} onChange={(e) => setValue(e.target.value)} options={CATEGORY_OPTIONS} />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={k === "reject"}
        icon={<Ban className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Reject ${s.name}?`}
        description={`It comes off the ${businesses(s.uses)} that typed it in, and their owners are asked to pick from the official list instead.`}
        confirmLabel="Reject it"
        confirmVariant="danger"
        loading={del.isPending}
        onCancel={close}
        onConfirm={() => del.mutate(s.id, { onSuccess: () => ok("Suggestion rejected", `${s.name} · owners asked to pick again`), onError: fail })}
      />

      <DecisionDialog
        open={k === "merge"}
        icon={<Combine className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={`Merge ${numberWord(items.length)} services into one`}
        description={`Every business using any of these gets the one you keep. The other ${items.length - 1 === 1 ? "one disappears" : `${numberWord(items.length - 1)} disappear`} from the list members pick from.`}
        confirmLabel={`Merge into ${text.trim() || keep?.name || "one"}`}
        confirmDisabled={!keep || text.trim().length < 2}
        loading={merge.isPending}
        onCancel={close}
        onConfirm={() =>
          keep &&
          merge.mutate(
            { ids: items.map((x) => x.id), keepId: keep.id, name: text },
            {
              onSuccess: (r) => {
                close();
                toast({ tone: "success", icon: Combine, title: "Services merged", description: `${capital(businesses(total))} moved to ${r.service.name}` });
                opts.onMerged?.();
              },
              onError: fail,
            }
          )
        }
      >
        <fieldset className="rounded-lg bg-surface-page p-2">
          <legend className="sr-only">Which one to keep</legend>
          {items.map((x) => (
            <label key={x.id} className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm", value === x.id && "bg-white")}>
              <input
                type="radio"
                name="keep"
                className="size-4 accent-brand-500"
                checked={value === x.id}
                onChange={() => {
                  setValue(x.id);
                  setText(x.name);
                }}
              />
              <span className={cn("flex-1", value === x.id ? "font-medium text-ink" : "text-ink-muted")}>{x.name}</span>
              <span className="text-xs text-ink-subtle">{businesses(x.uses)}</span>
              {value === x.id && <span className="rounded-md bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">Keep this one</span>}
            </label>
          ))}
        </fieldset>
        <div>
          <FieldLabel htmlFor="svc-merge-name">The name members will see</FieldLabel>
          <Input id="svc-merge-name" value={text} onChange={(e) => setText(e.target.value)} />
          <p className="mt-1.5 text-xs text-ink-subtle">{capital(numberWord(total))} {total === 1 ? "business moves" : "businesses move"} onto this name. Their profiles update by themselves.</p>
        </div>
      </DecisionDialog>
    </>
  ) : null;

  return { start, dialogs };
}
