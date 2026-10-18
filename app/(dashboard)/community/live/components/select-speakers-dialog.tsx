"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useSpeakerCandidates } from "../hooks/use-live";
import type { Person } from "../type";
import { PersonAvatar } from "./person-avatar";

interface SelectSpeakersDialogProps {
  open: boolean;
  spaceId: string;
  selected: Person[];
  onCancel: () => void;
  onContinue: (people: Person[]) => void;
}

export function SelectSpeakersDialog(props: SelectSpeakersDialogProps) {
  // Remount on open so the draft always starts from the committed selection.
  return props.open ? <Inner {...props} /> : null;
}

function Inner({
  open,
  spaceId,
  selected,
  onCancel,
  onContinue,
}: SelectSpeakersDialogProps) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Record<string, Person>>(() =>
    Object.fromEntries(selected.map((p) => [p.id, p]))
  );
  const { data: candidates = [], isLoading } = useSpeakerCandidates(
    spaceId,
    open
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? candidates.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.username.toLowerCase().includes(q)
        )
      : candidates;
  }, [candidates, query]);

  const toggle = (p: Person): void =>
    setDraft((d) => {
      const next = { ...d };
      if (next[p.id]) delete next[p.id];
      else next[p.id] = p;
      return next;
    });

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label="Select speakers"
      placement="center"
      className="max-w-[646px]"
    >
      <div className="flex h-[min(566px,calc(100dvh-2rem))] flex-col p-6">
        <h2 className="text-base font-semibold text-ink">Select Speakers</h2>

        <label className="relative mt-4 block">
          <span className="sr-only">Search members</span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search members"
            className="h-11 w-full rounded-full bg-surface-page pl-10 pr-4 text-sm outline-none placeholder:text-ink-subtle focus:ring-2 focus:ring-brand-200"
          />
        </label>

        <ul className="mt-3 min-h-0 flex-1 overflow-y-auto" aria-label="Members">
          {isLoading && (
            <li className="py-8 text-center text-sm text-ink-muted">
              Loading members…
            </li>
          )}
          {!isLoading && visible.length === 0 && (
            <li className="py-8 text-center text-sm text-ink-muted">
              No members match “{query}”.
            </li>
          )}
          {visible.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-surface-page">
                <PersonAvatar name={p.name} src={p.avatarUrl} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {p.name}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">
                    @{p.username}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(draft[p.id])}
                  onChange={() => toggle(p)}
                  className="size-5 rounded accent-brand-500"
                />
              </label>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button type="button" variant="outline" size="lg" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={() => onContinue(Object.values(draft))}
          >
            Continue
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
