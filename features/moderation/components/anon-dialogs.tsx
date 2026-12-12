"use client";

import { CircleCheck, LifeBuoy, LockOpen, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useCrisisResources } from "@/features/settings/hooks/use-settings";
import { useToastStore } from "@/stores/toast-store";
import { useApproveAnon, useRejectAnon, useSendAnonResources, useUnmaskAnon } from "../hooks/use-moderation";
import type { AnonPost, AnonRejectReason } from "../types";
import { ActionDialog, FieldLabel } from "./shared";
import { useUnmaskGate } from "./unmask-gate";
import { ref, REJECT_REASON_LABEL, UNMASK_MIN_JUSTIFICATION, WHY_OPTIONS } from "../data/labels";

type Open =
  | { kind: "approve" | "reject"; posts: AnonPost[]; onDone?: () => void }
  | { kind: "resources" | "unmask"; posts: [AnonPost]; onDone?: () => void };

const REASONS = Object.keys(REJECT_REASON_LABEL) as AnonRejectReason[];
const few = (n: number) => (n === 1 ? "this post" : n <= 10 ? `all ${["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n]}` : `all ${n}`);

/** Approve, reject, send resources and unmask for anonymous posts. Shared by the queue and the review page. */
export function useAnonActions() {
  const toast = useToastStore((s) => s.push);
  const router = useRouter();
  const approve = useApproveAnon();
  const reject = useRejectAnon();
  const resources = useSendAnonResources();
  const unmask = useUnmaskAnon();
  const lines = (useCrisisResources().data ?? []).filter((r) => r.isActive);
  const [open, setOpen] = useState<Open | null>(null);
  const [reason, setReason] = useState<AnonRejectReason>("selling");
  const [note, setNote] = useState("");
  const [why, setWhy] = useState("");
  const [decide, setDecide] = useState("");
  const [typed, setTyped] = useState("");

  const close = () => setOpen(null);
  const gate = useUnmaskGate("anon-unmask-code", close);
  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." });
  const posts = open?.posts ?? [];
  const one = posts.length === 1 ? posts[0] : undefined;
  const ids = posts.map((p) => p.id);
  const done = () => {
    const after = open?.onDone;
    setOpen(null);
    after?.();
  };

  const start = {
    approve: (p: AnonPost[], onDone?: () => void) => setOpen({ kind: "approve", posts: p, onDone }),
    reject: (p: AnonPost[], onDone?: () => void) => {
      setReason(p[0]?.flag === "spam" ? "selling" : "not_anonymous");
      setNote("");
      setOpen({ kind: "reject", posts: p, onDone });
    },
    resources: (p: AnonPost) => setOpen({ kind: "resources", posts: [p] }),
    unmask: (p: AnonPost) => {
      setWhy(WHY_OPTIONS.unmask[0] ?? "");
      setDecide("");
      setTyped("");
      gate.reset();
      setOpen({ kind: "unmask", posts: [p] });
    },
  };

  const dialogs = (
    <>
      <ActionDialog
        open={open?.kind === "approve"}
        action="approve"
        title={one ? "Publish this post anonymously?" : `Publish ${posts.length} posts anonymously?`}
        description={
          one
            ? `It goes into ${one.space} straight away, with the author hidden. She is told it went live. Nothing about her reaches the feed, and approving does not reveal her to you or to anyone else.`
            : "Each one goes into its space straight away, with the author hidden. Bulk approve skips reading them, so only do it for a batch you have already read."
        }
        cancelLabel="Not yet"
        confirmLabel={one ? "Approve and publish" : `Approve ${few(posts.length)}`}
        confirmVariant="primary"
        loading={approve.isPending}
        onCancel={close}
        onConfirm={() =>
          approve.mutate(ids, {
            onSuccess: (n) => {
              toast({
                tone: "success",
                title: one ? `${ref(one)} is live` : `${n} ${n === 1 ? "post" : "posts"} published`,
                description: one ? `Published anonymously in ${one.space}. Written to the action log.` : n < ids.length ? `${ids.length - n} were already decided.` : "Each one written to the action log",
              });
              done();
            },
            onError: fail,
          })
        }
      >
        <ul className="space-y-3 rounded-xl border border-line bg-surface-page/60 p-4">
          {[
            ["She is told", "A notification saying her post is live. No name attached to it anywhere."],
            ["It is logged", "Under your name in the moderation action log, as an approval."],
            ["It can still be reported", "Once live it behaves like any other post and members can report it."],
          ].map(([t, d]) => (
            <li key={t} className="flex gap-2.5">
              <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <span>
                <span className="block text-sm font-medium text-ink">{t}</span>
                <span className="block text-xs text-ink-subtle">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </ActionDialog>

      <ActionDialog
        open={open?.kind === "reject"}
        action="reject"
        title={one ? "Reject this post?" : `Reject ${posts.length} posts?`}
        description={`It never reaches the feed. ${one ? "She is" : "Each author is"} told it was rejected and given the reason you pick, so choose one she can act on.`}
        confirmLabel={one ? "Reject the post" : `Reject ${few(posts.length)}`}
        confirmVariant="danger"
        loading={reject.isPending}
        onCancel={close}
        onConfirm={() =>
          reject.mutate(
            { ids, reason, note: note.trim() },
            {
              onSuccess: (n) => {
                toast({ tone: "success", title: one ? `${ref(one)} rejected` : `${n} ${n === 1 ? "post" : "posts"} rejected`, description: `Reason given: ${REJECT_REASON_LABEL[reason]}` });
                done();
              },
              onError: fail,
            }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="anon-reason">Reason she is given</FieldLabel>
          <Select id="anon-reason" value={reason} onChange={(e) => setReason(e.target.value as AnonRejectReason)} options={REASONS.map((r) => ({ value: r, label: REJECT_REASON_LABEL[r] }))} />
        </div>
        <div>
          <FieldLabel htmlFor="anon-note">
            Anything you want to add <span className="font-normal text-ink-subtle">(optional)</span>
          </FieldLabel>
          <Textarea id="anon-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="She sees this with the rejection. Write it as if she is reading it, because she is." />
        </div>
        <p className="rounded-lg bg-surface-page px-3.5 py-3 text-xs leading-5 text-ink-muted">
          Rejecting does not reveal her and does not count as a strike. Repeated rejections are visible to Ifedayo only, as a count, with no name.
        </p>
      </ActionDialog>

      <ActionDialog
        open={open?.kind === "resources"}
        action="resources"
        title="Send her the crisis resources?"
        description="A short private message with places she can talk to somebody. It does not approve or reject the post, it reaches her without telling you who she is, and it is recorded."
        confirmLabel="Send the resources"
        confirmVariant="primary"
        loading={resources.isPending}
        onCancel={close}
        onConfirm={() =>
          one &&
          resources.mutate(one.id, {
            onSuccess: () => {
              toast({ tone: "success", icon: LifeBuoy, title: "Resources sent", description: `${ref(one)} · sent privately, still waiting for a decision` });
              done();
            },
            onError: fail,
          })
        }
      >
        <ul className="space-y-3 rounded-lg bg-surface-page p-4">
          {lines.map((r) => (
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
      </ActionDialog>

      <ActionDialog
        open={open?.kind === "unmask"}
        action="unmask"
        title="Unmask this anonymous member?"
        description="The identity is stored apart from the post. This is a deliberate lookup, allowed only where there is an immediate risk to someone’s life."
        confirmLabel="Unmask and open the record"
        confirmVariant="danger"
        confirmDisabled={decide.trim().length < UNMASK_MIN_JUSTIFICATION || typed.trim().toUpperCase() !== "UNMASK" || !gate.ready}
        loading={gate.verifying || unmask.isPending}
        className="max-w-[540px]"
        onCancel={close}
        onConfirm={() =>
          one &&
          gate.run((mfaToken) =>
            unmask.mutate(
            { id: one.id, why, message: decide.trim(), mfaToken },
            {
              onSuccess: (entry) => {
                toast({ tone: "error", icon: LockOpen, title: "Unmask recorded", description: `${ref(one)}, written to the action log. The Owner has been emailed.` });
                setOpen(null);
                router.push(entry.entryId ? `/community/moderation/log?entry=${encodeURIComponent(entry.entryId)}` : "/community/moderation/log?group=unmasks");
              },
              onError: fail,
            }
            )
          )
        }
      >
        <div role="alert" className="flex gap-3 rounded-lg border border-danger/20 bg-danger-soft p-3.5 text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-medium">This cannot be undone and it cannot be hidden.</p>
            <p className="mt-0.5 text-xs leading-5">Your name, the reason and the time go into the audit log permanently. Ifedayo is emailed within the minute. The member is never told.</p>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="anon-unmask-why">Reason</FieldLabel>
          <Select id="anon-unmask-why" value={why} onChange={(e) => setWhy(e.target.value)} options={WHY_OPTIONS.unmask.map((w) => ({ value: w, label: w }))} />
          <p className="mt-1.5 text-xs text-ink-subtle">The four reasons agreed in the safeguarding policy. There is no other option.</p>
        </div>
        <div>
          <FieldLabel htmlFor="anon-unmask-decide">What made you decide</FieldLabel>
          <Input id="anon-unmask-decide" value={decide} placeholder="Required. Written into the log next to your name." onChange={(e) => setDecide(e.target.value)} />
          {decide.trim().length > 0 && decide.trim().length < UNMASK_MIN_JUSTIFICATION && <p className="mt-1 text-xs text-ink-subtle">A little more, so whoever reads the log later understands why.</p>}
        </div>
        <div>
          <FieldLabel htmlFor="anon-unmask-type">Type UNMASK to confirm</FieldLabel>
          <Input id="anon-unmask-type" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} className="font-medium uppercase tracking-widest" />
        </div>
        {gate.field}
      </ActionDialog>
    </>
  );

  return { start, dialogs, pending: approve.isPending || reject.isPending };
}
