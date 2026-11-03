"use client";

import { Archive, Award, Ban, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToastStore } from "@/stores/toast-store";
import { CHANGES_REASONS, REJECT_REASONS } from "../data/mock";
import {
  useArchiveBusiness,
  useAskForChanges,
  useDeleteBusiness,
  useMessageOwner,
  useRejectBusiness,
  useRemoveTick,
  useRestoreBusiness,
  useUndoChanges,
  useVerifyBusiness,
} from "../hooks/use-directory";
import type { Business } from "../types";
import { DecisionDialog, FieldLabel, firstName } from "./shared";

type Kind = "verify" | "changes" | "reject" | "untick" | "archive" | "delete" | "message";

const CHANGES_TEXT: Record<string, (b: Business) => string> = {
  "Something does not match the registration": () =>
    "The CAC number on your form does not match the name on the certificate. Upload the certificate again, or correct the number, and send it back.",
  "A document is unreadable": () => "We could not read your proof of address. Upload a clearer copy, a photo in good light or the original PDF, and send it back.",
  "The logo cannot be used": () => "Your logo looks like a screenshot. Upload the original file (PNG or SVG) and send it back.",
  "Services do not match the description": (b) =>
    `The services you picked do not match how you describe ${b.name}. Pick the services you offer, and send it back.`,
  "Something else": () => "",
};

const REJECT_TEXT: Record<string, (b: Business) => string> = {
  "The business type is not allowed in the directory": () =>
    "We do not list lending or investment businesses in the DANG directory. This is about the category, not about you.",
  "The registration could not be verified": () => "We could not match your CAC number with the public register. If you think this is wrong, you can appeal once.",
  "Duplicate of a business already listed": () => "This business is already listed in the directory. Edit the existing profile instead.",
  "Same owner as a banned account": () => "We cannot list this business. If you think this is wrong, you can appeal once.",
  "Something else": () => "",
};

/** State + dialogs for every business decision; shared by the tables and the detail page. */
export function useBusinessActions(opts: { onDeleted?: () => void } = {}) {
  const toast = useToastStore((s) => s.push);
  const verify = useVerifyBusiness();
  const changes = useAskForChanges();
  const reject = useRejectBusiness();
  const untick = useRemoveTick();
  const archive = useArchiveBusiness();
  const restore = useRestoreBusiness();
  const del = useDeleteBusiness();
  const message = useMessageOwner();
  const undoChanges = useUndoChanges();
  const [open, setOpen] = useState<{ kind: Kind; b: Business } | null>(null);
  const [reason, setReason] = useState("");
  const [text, setText] = useState("");

  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." });
  const done = (title: string, description?: string) => {
    setOpen(null);
    toast({ tone: "success", title, description });
  };

  const start = (kind: Kind, b: Business) => {
    setOpen({ kind, b });
    setText("");
    if (kind === "changes") {
      const r = CHANGES_REASONS[0]!;
      setReason(r);
      setText(CHANGES_TEXT[r]?.(b) ?? "");
    } else if (kind === "reject") {
      const r = REJECT_REASONS[0]!;
      setReason(r);
      setText(REJECT_TEXT[r]?.(b) ?? "");
    } else if (kind === "message") setText(`Hi ${firstName(b.owner.name)}, `);
  };

  const restoreNow = (b: Business) =>
    restore.mutate(b.id, {
      onSuccess: () => toast({ tone: "success", title: "Restored to the directory", description: `${b.name} is back, without the tick until it is checked again.` }),
      onError: fail,
    });

  const b = open?.b;
  const k = open?.kind;
  const pickReason = (list: string[], texts: Record<string, (b: Business) => string>, label: string) => (
    <div>
      <FieldLabel htmlFor="dir-reason">{label}</FieldLabel>
      <Select
        id="dir-reason"
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          if (b) setText(texts[e.target.value]?.(b) ?? "");
        }}
        options={list.map((r) => ({ value: r, label: r }))}
      />
    </div>
  );
  const textField = (label: string, placeholder?: string) => (
    <div>
      <FieldLabel htmlFor="dir-text">{label}</FieldLabel>
      <Textarea id="dir-text" rows={3} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} />
    </div>
  );

  const dialogs = b ? (
    <>
      <DecisionDialog
        open={k === "verify"}
        icon={<Award className="size-6" aria-hidden />}
        tile="bg-success-soft text-success"
        title={`Verify ${b.name}?`}
        description={`It gets the tick, goes live in the directory and shows up in search and matching. ${firstName(b.owner.name)} is told straight away.`}
        confirmLabel="Verify and list it"
        loading={verify.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => verify.mutate(b.id, { onSuccess: () => {
            setOpen(null);
            toast({ tone: "success", icon: Award, title: "Verified", description: `${b.name} is live in the directory` });
          }, onError: fail })}
      >
        <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
          {[
            ["CAC number", b.cac],
            ["Owner", b.owner.name],
            ["Industry", b.industry],
            ["City", b.city],
          ].map(([l, v]) => (
            <div key={l} className="flex justify-between gap-4">
              <dt className="text-ink-muted">{l}</dt>
              <dd className="font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </DecisionDialog>

      <DecisionDialog
        open={k === "changes"}
        icon={<Pencil className="size-5" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title="Send it back for changes"
        description="It stays off the directory until she resubmits. Tell her exactly what to fix, in the words she will read."
        confirmLabel="Send it back"
        confirmDisabled={!text.trim()}
        loading={changes.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() =>
          changes.mutate(
            { id: b.id, reason, note: text.trim() },
            {
              onSuccess: () => {
                const previous = b.verification;
                setOpen(null);
                toast({
                  tone: "warning",
                  icon: Pencil,
                  title: "Sent back for changes",
                  description: `${b.name} · she has been told what to fix`,
                  action: previous
                    ? {
                        label: "Undo",
                        onClick: () =>
                          void undoChanges
                            .mutateAsync({ id: b.id, previous })
                            .then(() => toast({ tone: "info", title: "Back in the queue", description: `${b.name} is ${previous.state === "pending" ? "pending" : "waiting on changes"} again` }))
                            .catch(fail),
                      }
                    : undefined,
                });
              },
              onError: fail,
            }
          )
        }
      >
        {pickReason(CHANGES_REASONS, CHANGES_TEXT, "What is wrong")}
        {textField("What she will read")}
      </DecisionDialog>

      <DecisionDialog
        open={k === "reject"}
        icon={<Ban className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Reject this business?"
        description="It is never listed. She is told why and can appeal once. The profile stays on her account, it just does not appear in the directory."
        confirmLabel="Reject"
        confirmVariant="danger"
        confirmDisabled={!text.trim()}
        loading={reject.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => reject.mutate({ id: b.id, reason, note: text.trim() }, { onSuccess: () => done("Business rejected", `${b.name} · ${firstName(b.owner.name)} has been told why`), onError: fail })}
      >
        {pickReason(REJECT_REASONS, REJECT_TEXT, "Why")}
        {textField("What she will read")}
      </DecisionDialog>

      <DecisionDialog
        open={k === "untick"}
        icon={<Award className="size-6" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title={`Remove the tick from ${b.name}?`}
        description={`It stays in the directory as unverified and drops out of matching until it is checked again. ${firstName(b.owner.name)} is told why.`}
        confirmLabel="Remove the tick"
        confirmDisabled={!text.trim()}
        loading={untick.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => untick.mutate({ id: b.id, note: text.trim() }, { onSuccess: () => done("Tick removed", `${b.name} is now unverified`), onError: fail })}
      >
        {textField("What she will read", "Your CAC registration has lapsed. Renew it and send the new certificate to get the tick back.")}
      </DecisionDialog>

      <DecisionDialog
        open={k === "archive"}
        icon={<Archive className="size-5" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title={`Archive ${b.name}?`}
        description="It comes out of the directory and out of search. Nothing is deleted, and the owner keeps the profile on her account. You can restore it at any time from the Archived tab."
        confirmLabel="Archive it"
        loading={archive.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => archive.mutate(b.id, { onSuccess: () => done("Archived", `${b.name} is out of the directory`), onError: fail })}
      />

      <DecisionDialog
        open={k === "delete"}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Delete ${b.name} permanently?`}
        description="The profile, its documents and its views are removed for good, including from the owner’s account. Archive it instead if you might need it again."
        confirmLabel="Delete permanently"
        confirmVariant="danger"
        confirmDisabled={text.trim().toUpperCase() !== "DELETE"}
        loading={del.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() =>
          del.mutate(b.id, {
            onSuccess: () => {
              done("Deleted", `${b.name} was removed permanently`);
              opts.onDeleted?.();
            },
            onError: fail,
          })
        }
      >
        <div>
          <FieldLabel htmlFor="dir-delete">Type DELETE to confirm</FieldLabel>
          <Input id="dir-delete" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={k === "message"}
        icon={<MessageCircle className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={`Message ${b.owner.name}`}
        description={`About ${b.name}. It arrives in her DANG inbox from the DANG team.`}
        confirmLabel="Send message"
        confirmVariant="primary"
        confirmDisabled={text.trim().length < 3}
        loading={message.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => message.mutate({ id: b.id, message: text.trim() }, { onSuccess: () => done("Message sent", `To ${b.owner.name}`), onError: fail })}
      >
        {textField("Message")}
      </DecisionDialog>
    </>
  ) : null;

  return { start, restore: restoreNow, dialogs };
}
