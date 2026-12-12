"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { useModerators } from "../hooks/use-moderation";

interface AssignDialogProps {
  open: boolean;
  /** Report ids being assigned. */
  ids: string[];
  /** Pre-selects the current assignee when assigning one case. */
  currentId?: string | null;
  /** Open cases per admin id. */
  load?: Record<string, number>;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: (assigneeId: string) => void;
}

/** Super admins only: hand one or more reports to an admin. */
export function AssignDialog(props: AssignDialogProps) {
  return (
    <Dialog open={props.open} onClose={props.onCancel} label="Assign reports" placement="center" dismissible={!props.pending} className="max-w-[460px]">
      {/* Remounts per opening so the selection starts from the current assignee. */}
      {props.open && <AssignBody key={props.ids.join()} {...props} />}
    </Dialog>
  );
}

function AssignBody({ ids, currentId, load = {}, pending, onCancel, onConfirm }: AssignDialogProps) {
  const [pick, setPick] = useState<string>(currentId ?? "");
  const single = ids.length === 1;
  const unchanged = single && pick === currentId;
  const { list, meId } = useModerators();

  return (
    <div className="p-6">
      <h2 className="font-heading text-xl font-medium">{single ? `Assign ${ids[0]}` : `Assign ${ids.length} reports`}</h2>
      <p className="mt-1 text-sm text-ink-muted">They’ll see {single ? "it" : "them"} under Assigned to me. Resolved cases are skipped.</p>

      <div role="radiogroup" aria-label="Admin" className="mt-5 space-y-2">
        {list.map((m) => {
          const on = pick === m.id;
          const open = load[m.id] ?? 0;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPick(m.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                on ? "border-brand-500 bg-brand-50" : "border-line hover:bg-surface-page"
              )}
            >
              <Avatar name={m.name} src={m.avatarUrl} className="size-9 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">
                  {m.name}
                  {m.id === meId && <span className="font-normal text-ink-subtle"> (you)</span>}
                  {m.id === currentId && <span className="font-normal text-ink-subtle"> · assigned now</span>}
                </span>
                <span className="block truncate text-xs text-ink-subtle">{m.role}</span>
              </span>
              <span className="shrink-0 text-xs text-ink-subtle">{open === 0 ? "No open cases" : `${open} open`}</span>
              <span
                aria-hidden
                className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-brand-500 bg-brand-500 text-white" : "border-line")}
              >
                {on && <Check className="size-3" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button onClick={() => pick && onConfirm(pick)} disabled={!pick || unchanged || pending}>
          {pending ? "Assigning…" : "Assign"}
        </Button>
      </div>
    </div>
  );
}
