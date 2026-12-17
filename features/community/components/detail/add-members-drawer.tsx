/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useToastStore } from "@/stores/toast-store";
import { useAddMembers, useMemberCandidates } from "../../hooks/use-community";
import type { MemberRole } from "../../type";

interface AddMembersDrawerProps {
  open: boolean;
  spaceId: string;
  role: MemberRole;
  onClose: () => void;
}

const COPY: Readonly<
  Record<MemberRole, { title: string; description: string; noun: string }>
> = {
  member: {
    title: "Add Members",
    description: "Invite members to join this space.",
    noun: "members",
  },
  moderator: {
    title: "Add Members",
    description:
      "Invite members to help manage this space and collaborate with you.",
    noun: "moderators",
  },
};

export function AddMembersDrawer({
  open,
  spaceId,
  role,
  onClose,
}: AddMembersDrawerProps) {
  const copy = COPY[role];
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const debounced = useDebouncedValue(search);
  const candidates = useMemberCandidates(spaceId, debounced, open, role);
  const add = useAddMembers(spaceId);
  const toast = useToastStore((s) => s.push);

  // Always start clean when reopened.
  useEffect(() => {
    if (!open) {
      setSearch("");
      setSelected(new Set());
    }
  }, [open]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = () =>
    add.mutate(
      { userIds: [...selected], role },
      {
        onSuccess: () => {
          toast({
            tone: "success",
            title: `${selected.size} ${
              selected.size === 1 ? copy.noun.replace(/s$/, "") : copy.noun
            } added`,
          });
          onClose();
        },
        onError: () =>
          toast({
            tone: "error",
            title: `Couldn’t add ${copy.noun}`,
            description: "Please try again.",
          }),
      },
    );

  const items = candidates.data ?? [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label={copy.title}
      dismissible={!add.isPending}
    >
      <DialogHeader
        title={copy.title}
        description={copy.description}
        onClose={onClose}
      />
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="px-6 pt-5">
          <SearchInput
            aria-label="Search DANG members"
            placeholder="Search DANG members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <ul className="mt-3 min-h-0 flex-1 overflow-y-auto px-6">
          {candidates.isLoading &&
            Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="py-3">
                <Skeleton className="h-10" />
              </li>
            ))}
          {!candidates.isLoading && items.length === 0 && (
            <li className="py-12 text-center text-sm text-ink-subtle">
              No people found.
            </li>
          )}
          {items.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-3 py-2.5">
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {c.name}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">
                    {c.username}
                  </span>
                </span>
                <Checkbox
                  checked={selected.has(c.id)}
                  onChange={() => toggle(c.id)}
                  aria-label={`Select ${c.name}`}
                  className="size-5"
                />
              </label>
            </li>
          ))}
        </ul>
        <div className="mx-6 flex justify-between gap-3 border-t border-line py-4">
          <Button
            variant="outline"
            size="lg"
            onClick={onClose}
            disabled={add.isPending}
          >
            Cancel
          </Button>
          <Button
            size="lg"
            onClick={submit}
            loading={add.isPending}
            disabled={selected.size === 0}
          >
            {selected.size > 0
              ? `Add ${selected.size} ${
                  selected.size === 1 ? copy.noun.replace(/s$/, "") : copy.noun
                }`
              : "Add Members"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
