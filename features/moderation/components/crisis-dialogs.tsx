"use client";

import { LifeBuoy, LockOpen, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCrisisResources } from "@/features/settings/hooks/use-settings";
import { useToastStore } from "@/stores/toast-store";
import { useActOnSignal, useAssignSignal, useModerators } from "../hooks/use-moderation";
import type { CrisisSignal } from "../types";
import { ActionDialog, FieldLabel, timeAgo } from "./shared";
import { useUnmaskGate } from "./unmask-gate";
import { ref, UNMASK_MIN_JUSTIFICATION, WHY_OPTIONS } from "../data/labels";

/** The API refuses a check-in message shorter than this. */
const CHECKIN_MIN = 20;

const CHECKIN =
  "Hi. Somebody from the DANG team read your post in Confessions and wanted you to know it was heard. You do not have to reply. If you ever want to talk to somebody, here is where you can.";

type Kind = "checkin" | "resources" | "escalate" | "unmask";

export function useCrisisActions() {
  const toast = useToastStore((s) => s.push);
  const act = useActOnSignal();
  const assign = useAssignSignal();
  const { meId } = useModerators();
  const [open, setOpen] = useState<{ kind: Kind; signal: CrisisSignal; now: number } | null>(null);
  const [message, setMessage] = useState("");
  const [why, setWhy] = useState("");
  const [attach, setAttach] = useState(true);
  const [typed, setTyped] = useState("");
  const router = useRouter();
  const gate = useUnmaskGate("crisis-unmask-code", () => setOpen(null));
  // The lines are kept in Settings › Safety so they are updated in one place.
  const safety = useCrisisResources();
  const resources = (safety.data ?? []).filter((r) => r.isActive);

  const start = (kind: Kind, signal: CrisisSignal, now: number) => {
    setOpen({ kind, signal, now });
    setAttach(true);
    if (kind === "checkin") setMessage(CHECKIN.replace("Confessions", signal.space));
    else if (kind === "escalate") {
      setWhy(WHY_OPTIONS.escalate[0] ?? "");
      setMessage(
        `${signal.source} in ${signal.space}, flagged for ${signal.signal.toLowerCase()}, posted ${timeAgo(signal.postedAt, now).toLowerCase()}. ${signal.replies ? `${signal.replies} replies so far.` : "Nobody has replied to her yet."} I did not want to make the call on whether to unmask.`
      );
    } else if (kind === "unmask") {
      setWhy(WHY_OPTIONS.unmask[0] ?? "");
      setMessage("");
      setTyped("");
      gate.reset();
    }
  };
  const close = () => setOpen(null);
  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." });

  const run = (input: Parameters<typeof act.mutate>[0]["input"], onDone: (entryId: string | null) => void) =>
    act.mutate({ id: open?.signal.id ?? "", input }, { onSuccess: (r) => { setOpen(null); onDone(r.entryId); }, onError: fail });

  const markCheckedIn = (s: CrisisSignal) =>
    act.mutate(
      { id: s.id, input: { action: "checked_in" } },
      { onSuccess: () => toast({ tone: "success", title: "Marked as checked in", description: `${ref(s)} · recorded against your name` }), onError: fail }
    );

  const assignToMe = (s: CrisisSignal) =>
    assign.mutate({ id: s.id, assigneeId: meId }, { onSuccess: () => toast({ tone: "success", title: "Assigned to you", description: ref(s) }), onError: fail });

  const s = open?.signal;
  const common = { loading: act.isPending, onCancel: close };

  const dialogs = (
    <>
      <ActionDialog
        {...common}
        open={open?.kind === "checkin"}
        action="checkin"
        title="Send a check-in"
        description="She stays anonymous. This arrives as a private message from the DANG team, and nothing in it says she was flagged."
        confirmLabel="Send it"
        confirmVariant="primary"
        confirmDisabled={message.trim().length < CHECKIN_MIN}
        onConfirm={() =>
          run({ action: "checkin", message: message.trim(), attachResources: attach }, () =>
            toast({ tone: "success", title: "Check-in sent", description: `${s ? ref(s) : ""} · ${attach ? "with support resources" : "message only"}` })
          )
        }
      >
        <div>
          <FieldLabel htmlFor="crisis-message">Message</FieldLabel>
          <Textarea id="crisis-message" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
          {message.trim().length > 0 && message.trim().length < CHECKIN_MIN && <p className="mt-1 text-xs text-ink-subtle">At least {CHECKIN_MIN} characters, so it reads as a real message.</p>}
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Attach support resources</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-brand-50 px-3.5 py-3 text-sm text-brand-700">
            <LifeBuoy className="size-4 text-brand-500" aria-hidden />
            <span className="flex-1">The resource list set in Settings</span>
            <Switch checked={attach} onChange={(e) => setAttach(e.target.checked)} aria-label="Attach support resources" />
          </label>
          <p className="mt-2 text-xs text-ink-subtle">Nigeria and UK lines, kept in Settings so they are updated in one place rather than typed out here.</p>
        </div>
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.kind === "resources"}
        action="resources"
        title="Send the support resources?"
        description="A short private message with the list of places she can talk to somebody. No mention of the post, the flag, or this screen."
        confirmLabel="Send the resources"
        confirmVariant="primary"
        onConfirm={() => run({ action: "resources" }, () => toast({ tone: "success", title: "Resources sent", description: `${s ? ref(s) : ""} · sent privately` }))}
      >
        <div className="rounded-lg bg-surface-page p-4">
          <p className="text-xs text-ink-subtle">What she receives</p>
          <ul className="mt-2 space-y-3">
            {resources.map((r) => (
              <li key={r.id} className="flex gap-3">
                <LifeBuoy className="mt-0.5 size-4 shrink-0 text-brand-500" aria-hidden />
                <span>
                  <span className="block text-sm font-medium text-ink">{r.region}</span>
                  <span className={r.name ? "block text-xs text-ink-subtle" : "block text-xs text-[#c2701f]"}>
                    {r.name ? [r.name, r.contact, r.hours].filter(Boolean).join(" · ") : "Not set yet. Add it in Settings › Safety"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.kind === "escalate"}
        action="escalate"
        title="Escalate to the Owner"
        description="She gets this immediately, on her phone, with a link straight to the signal. Use it for anything you should not be deciding on your own."
        confirmLabel="Escalate now"
        confirmDisabled={!message.trim()}
        onConfirm={() =>
          run({ action: "escalate", why, message: message.trim() }, () => toast({ tone: "success", title: "Escalated to the Owner", description: `${s ? ref(s) : ""} · she has been notified` }))
        }
      >
        <div>
          <FieldLabel htmlFor="crisis-why">Why</FieldLabel>
          <Select id="crisis-why" value={why} onChange={(e) => setWhy(e.target.value)} options={WHY_OPTIONS.escalate.map((w) => ({ value: w, label: w }))} />
        </div>
        <div>
          <FieldLabel htmlFor="crisis-know">What she needs to know</FieldLabel>
          <Textarea id="crisis-know" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.kind === "unmask"}
        action="unmask"
        title="Unmask this anonymous member?"
        description="Anonymous posts are stored with the identity kept apart from the post. This is a deliberate lookup, allowed only where there is a credible risk to someone’s life."
        confirmLabel="Unmask and open the record"
        confirmVariant="danger"
        confirmDisabled={message.trim().length < UNMASK_MIN_JUSTIFICATION || typed.trim().toUpperCase() !== "UNMASK" || !gate.ready}
        loading={gate.verifying || act.isPending}
        className="max-w-[540px]"
        onConfirm={() =>
          gate.run((mfaToken) =>
            run({ action: "unmask", why, message: message.trim(), mfaToken }, (entryId) => {
              toast({ tone: "error", icon: LockOpen, title: "Unmask recorded", description: `${s ? ref(s) : ""}, written to the action log` });
              // "Open the record": the permanent log entry, which is where the identity lookup is recorded.
              router.push(entryId ? `/community/moderation/log?entry=${encodeURIComponent(entryId)}` : "/community/moderation/log");
            })
          )
        }
      >
        <div role="alert" className="flex gap-3 rounded-lg border border-danger/20 bg-danger-soft p-3.5 text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-medium">This cannot be undone and it cannot be hidden.</p>
            <p className="mt-0.5 text-xs leading-5">Your name, the reason and the time are written into the action log permanently. Ifedayo is notified. The member is never told.</p>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="crisis-reason">Reason</FieldLabel>
          <Select id="crisis-reason" value={why} onChange={(e) => setWhy(e.target.value)} options={WHY_OPTIONS.unmask.map((w) => ({ value: w, label: w }))} />
          <p className="mt-1.5 text-xs text-ink-subtle">The four reasons here are the ones agreed in the safeguarding policy. There is no other option.</p>
        </div>
        <div>
          <FieldLabel htmlFor="crisis-decide">What made you decide</FieldLabel>
          <Input id="crisis-decide" required value={message} placeholder="Required. Written into the log next to your name." onChange={(e) => setMessage(e.target.value)} />
          {message.trim().length > 0 && message.trim().length < UNMASK_MIN_JUSTIFICATION && <p className="mt-1 text-xs text-ink-subtle">A little more, so whoever reads the log later understands why.</p>}
        </div>
        <div>
          <FieldLabel htmlFor="crisis-unmask-confirm">Type UNMASK to confirm</FieldLabel>
          <Input id="crisis-unmask-confirm" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} className="font-medium uppercase tracking-widest" />
        </div>
        {gate.field}
      </ActionDialog>
    </>
  );

  return { start, markCheckedIn, assignToMe, dialogs, pending: act.isPending };
}
