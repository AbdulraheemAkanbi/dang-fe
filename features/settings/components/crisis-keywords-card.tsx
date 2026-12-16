"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DecisionDialog } from "@/components/ui/decision-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { CRISIS_CATEGORIES, errorMessage, type CrisisCategory, type CrisisKeyword, type KeywordStrength } from "@/services";
import { useToastStore } from "@/stores/toast-store";
import { useAddCrisisKeyword, useCrisisKeywords, useRemoveCrisisKeyword, useUpdateCrisisKeyword } from "../hooks/use-settings";
import { Segmented, SettingsCard } from "./shared";

export const CATEGORY_LABEL: Record<CrisisCategory, string> = {
  HOPELESSNESS: "Hopelessness",
  SELF_HARM: "Self-harm",
  UNSAFE_AT_HOME: "Unsafe at home",
};
const STRENGTH_LABEL: Record<KeywordStrength, string> = { STRONG: "Strong", MODERATE: "Moderate" };
const CATEGORY_OPTIONS = CRISIS_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));
const STRENGTH_OPTIONS = [
  { value: "MODERATE", label: "Moderate: needs other signs too" },
  { value: "STRONG", label: "Strong: clear on its own" },
];

type Filter = CrisisCategory | "ALL";

/** The phrases the crisis detector listens for (`/admin/settings/safety/crisis-keywords`). */
export function CrisisKeywordsCard() {
  const toast = useToastStore((s) => s.push);
  const { data, error, isPending } = useCrisisKeywords();
  const add = useAddCrisisKeyword();
  const update = useUpdateCrisisKeyword();
  const remove = useRemoveCrisisKeyword();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [phrase, setPhrase] = useState("");
  const [category, setCategory] = useState<CrisisCategory>("HOPELESSNESS");
  const [strength, setStrength] = useState<KeywordStrength>("MODERATE");
  const [removing, setRemoving] = useState<CrisisKeyword | null>(null);
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e, "Please try again.") });

  const list = (data ?? []).filter((k) => filter === "ALL" || k.category === filter);
  const count = (c: Filter) => (data ?? []).filter((k) => c === "ALL" || k.category === c).length;
  const text = phrase.trim();
  const tooShort = text.length > 0 && text.length < 3;

  const submit = () =>
    text.length >= 3 &&
    add.mutate(
      { phrase: text, category, strength },
      {
        onSuccess: (k) => {
          setPhrase("");
          toast({ tone: "success", title: "Phrase added", description: `“${k.phrase || text}” · ${CATEGORY_LABEL[category]}, ${STRENGTH_LABEL[strength].toLowerCase()}` });
        },
        onError: fail("Couldn’t add that phrase"),
      }
    );

  return (
    <SettingsCard
      title="What the detector listens for"
      description="Phrases that flag a post as a possible crisis. Strong phrases are enough on their own; moderate ones only count alongside other signs. Nothing is removed automatically: a person always looks."
    >
      <form
        className="flex flex-wrap items-end gap-2 border-b border-line px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="min-w-[200px] flex-1">
          <label htmlFor="kw-phrase" className="mb-1.5 block text-[13px] font-medium text-ink">
            New phrase
          </label>
          <Input id="kw-phrase" className="h-10" maxLength={120} placeholder="e.g. no reason to keep going" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
        </div>
        <div className="w-[170px] shrink-0"><Select aria-label="Category" className="h-10" value={category} onChange={(e) => setCategory(e.target.value as CrisisCategory)} options={CATEGORY_OPTIONS} /></div>
        <div className="w-[240px] shrink-0"><Select aria-label="Strength" className="h-10" value={strength} onChange={(e) => setStrength(e.target.value as KeywordStrength)} options={STRENGTH_OPTIONS} /></div>
        <Button type="submit" variant="dark" loading={add.isPending} disabled={text.length < 3} leftIcon={<Plus className="size-4" aria-hidden />}>
          Add
        </Button>
        {tooShort && <p className="w-full text-xs text-ink-subtle">At least 3 characters. It is stored in lowercase without punctuation.</p>}
      </form>

      <div className="border-b border-line px-5 py-3">
        <Segmented
          label="Category"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "ALL", label: `All ${count("ALL")}` },
            ...CRISIS_CATEGORIES.map((c) => ({ value: c, label: `${CATEGORY_LABEL[c]} ${count(c)}` })),
          ]}
        />
      </div>

      {isPending ? (
        <div className="space-y-2 px-5 py-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : error && !data ? (
        <p className="px-5 py-4 text-sm text-ink-muted">{errorMessage(error, "Couldn’t load the phrases.")}</p>
      ) : list.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-ink-muted">{filter === "ALL" ? "No phrases yet. The detector has nothing to listen for." : "No phrases in this category."}</p>
      ) : (
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
          {list.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
              <span className={cn("min-w-0 flex-1 text-sm", k.isActive ? "text-ink" : "text-ink-subtle line-through")}>{k.phrase}</span>
              <div className="w-[150px] shrink-0"><Select
                aria-label={`Category for ${k.phrase}`}
                className="h-8 text-xs"
                value={k.category}
                onChange={(e) => update.mutate({ id: k.id, category: e.target.value as CrisisCategory }, { onError: fail("Couldn’t change the category") })}
                options={CATEGORY_OPTIONS}
              /></div>
              <button
                type="button"
                title="Switch strength"
                onClick={() => update.mutate({ id: k.id, strength: k.strength === "STRONG" ? "MODERATE" : "STRONG" }, { onError: fail("Couldn’t change the strength") })}
              >
                <Badge tone={k.strength === "STRONG" ? "danger" : "neutral"}>{STRENGTH_LABEL[k.strength]}</Badge>
              </button>
              <Switch
                checked={k.isActive}
                aria-label={k.isActive ? `Switch off “${k.phrase}”` : `Switch on “${k.phrase}”`}
                onChange={(e) => update.mutate({ id: k.id, isActive: e.target.checked }, { onError: fail("Couldn’t switch it") })}
              />
              <button type="button" aria-label={`Remove “${k.phrase}”`} onClick={() => setRemoving(k)} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5 hover:text-danger">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <DecisionDialog
        open={removing !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Remove this phrase?"
        description={`The detector stops listening for “${removing?.phrase ?? ""}”. Posts it already flagged stay flagged. To pause it instead, switch it off.`}
        confirmLabel="Remove phrase"
        confirmVariant="danger"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              setRemoving(null);
              toast({ tone: "success", title: "Phrase removed", description: "It is in the audit log." });
            },
            onError: fail("Couldn’t remove that phrase"),
          })
        }
      />
    </SettingsCard>
  );
}
