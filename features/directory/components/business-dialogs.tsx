"use client";

import { Archive, Award, Ban, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { errorMessage } from "@/services/core/api-error";
import { CHANGES_REASONS, REJECT_REASONS } from "@/services/contracts/directory.contract";
import { useToastStore } from "@/stores/toast-store";
import {
  useArchiveBusiness,
  useAskForChanges,
  useDeleteBusiness,
  useDirectoryReasons,
  useMessageOwner,
  useRejectBusiness,
  useRemoveTick,
  useRestoreBusiness,
  useVerifyBusiness,
} from "../hooks/use-directory";
import type { Business, MessageChannel, Reason } from "../types";
import { DecisionDialog, FieldLabel, firstName } from "./shared";

type Kind = "verify" | "changes" | "reject" | "untick" | "archive" | "delete" | "message";

/** Starting text for each reason code; the admin edits it before sending (5–500 characters). */
const CHANGES_TEXT: Record<string, (b: Business) => string> = {
  REGISTRATION_MISMATCH: () =>
    "The CAC number on your form does not match the name on the certificate. Upload the certificate again, or correct the number, and send it back.",
  DOCUMENT_UNREADABLE: () => "We could not read your proof document. Upload a clearer copy, a photo in good light or the original PDF, and send it back.",
  LOGO_UNUSABLE: () => "Your logo looks like a screenshot. Upload the original file (PNG or SVG) and send it back.",
  SERVICES_MISMATCH: (b) => `The services you picked do not match how you describe ${b.name}. Pick the services you offer, and send it back.`,
  OTHER: () => "",
};

const REJECT_TEXT: Record<string, (b: Business) => string> = {
  CATEGORY_NOT_ALLOWED: () => "We do not list this kind of business in the DANG directory. This is about the category, not about you.",
  DOCUMENTS_NOT_VALID: () => "We could not match your CAC number with the public register. If you think this is wrong, you can appeal once.",
  NOT_A_REAL_BUSINESS: () => "We could not confirm that this is a trading business. If you think this is wrong, you can appeal once.",
  OWNER_MISMATCH: () => "The owner on the registration does not match your DANG account. If you think this is wrong, you can appeal once.",
  DUPLICATE: () => "This business is already listed in the directory. Edit the existing profile instead.",
  OTHER: () => "",
};

const CHANNELS: { value: MessageChannel; label: string }[] = [
  { value: "IN_APP", label: "In the app" },
  { value: "EMAIL", label: "By email" },
  { value: "BOTH", label: "In the app and by email" },
];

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
  const reasons = useDirectoryReasons().data;
  const changesReasons = reasons?.changes ?? CHANGES_REASONS;
  const rejectReasons = reasons?.reject ?? REJECT_REASONS;
  const [open, setOpen] = useState<{ kind: Kind; b: Business } | null>(null);
  const [reason, setReason] = useState("");
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [channel, setChannel] = useState<MessageChannel>("IN_APP");

  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: errorMessage(e) });
  const done = (title: string, description?: string) => {
    setOpen(null);
    toast({ tone: "success", title, description });
  };

  const start = (kind: Kind, b: Business) => {
    setOpen({ kind, b });
    setText("");
    if (kind === "changes") {
      const r = changesReasons[0]!.code;
      setReason(r);
      setText(CHANGES_TEXT[r]?.(b) ?? "");
    } else if (kind === "reject") {
      const r = rejectReasons[0]!.code;
      setReason(r);
      setText(REJECT_TEXT[r]?.(b) ?? "");
    } else if (kind === "message") {
      setText(`Hi ${firstName(b.owner.name)}, `);
      setSubject(`About ${b.name}`);
      setChannel("IN_APP");
    }
  };

  const restoreNow = (b: Business) =>
    restore.mutate(b.id, {
      onSuccess: () => toast({ tone: "success", title: "Restored to the directory", description: `${b.name} is back, without the tick until it is checked again.` }),
      onError: fail,
    });

  const b = open?.b;
  const k = open?.kind;
  const requestId = b?.verification?.id ?? "";
  const noteOk = text.trim().length >= 5 && text.trim().length <= 500;
  const pickReason = (list: Reason[], texts: Record<string, (b: Business) => string>, label: string) => (
    <div>
      <FieldLabel htmlFor="dir-reason">{label}</FieldLabel>
      <Select
        id="dir-reason"
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          if (b) setText(texts[e.target.value]?.(b) ?? "");
        }}
        options={list.map((r) => ({ value: r.code, label: r.label }))}
      />
    </div>
  );
  const textField = (label: string, placeholder?: string, max = 500) => (
    <div>
      <FieldLabel htmlFor="dir-text">{label}</FieldLabel>
      <Textarea id="dir-text" rows={3} value={text} maxLength={max} placeholder={placeholder} onChange={(e) => setText(e.target.value)} />
      <p className="mt-1 text-right text-xs text-ink-subtle">
        {text.length.toLocaleString()} / {max.toLocaleString()}
      </p>
    </div>
  );

  const dialogs = b ? (
    <>
      <DecisionDialog
        open={k === "verify"}
        icon={<Award className="size-6" aria-hidden />}
        tile="bg-success-soft text-success"
        title={`Verify ${b.name}?`}
        description={`It gets the tick, goes live in the directory and shows up in search and matching.${b.verification?.checking.startsWith("Changed") ? " The new details replace the old ones." : ""} ${firstName(b.owner.name)} is told straight away.`}
        confirmLabel="Verify and list it"
        loading={verify.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => verify.mutate(requestId, { onSuccess: () => {
            setOpen(null);
            toast({ tone: "success", icon: Award, title: "Verified", description: `${b.name} is live in the directory` });
          }, onError: fail })}
      >
        <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
          {[
            ["CAC number", b.verification?.cac ?? "—"],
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
        confirmDisabled={!noteOk}
        loading={changes.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() =>
          changes.mutate(
            { requestId, reason, note: text.trim() },
            {
              onSuccess: () => {
                setOpen(null);
                toast({ tone: "warning", icon: Pencil, title: "Sent back for changes", description: `${b.name} · ${firstName(b.owner.name)} has been told what to fix` });
              },
              onError: fail,
            }
          )
        }
      >
        {pickReason(changesReasons, CHANGES_TEXT, "What is wrong")}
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
        confirmDisabled={!noteOk}
        loading={reject.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => reject.mutate({ requestId, reason, note: text.trim() }, { onSuccess: () => done("Business rejected", `${b.name} · ${firstName(b.owner.name)} has been told why`), onError: fail })}
      >
        {pickReason(rejectReasons, REJECT_TEXT, "Why")}
        {textField("What she will read")}
      </DecisionDialog>

      <DecisionDialog
        open={k === "untick"}
        icon={<Award className="size-6" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title={`Remove the tick from ${b.name}?`}
        description={`It stays in the directory as unverified and drops out of matching until it is checked again. ${firstName(b.owner.name)} is told why.`}
        confirmLabel="Remove the tick"
        confirmDisabled={text.trim().length > 500}
        loading={untick.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() => untick.mutate({ id: b.id, note: text.trim() }, { onSuccess: () => done("Tick removed", `${b.name} is now unverified`), onError: fail })}
      >
        {textField("What she will read (optional)", "Your CAC registration has lapsed. Renew it and send the new certificate to get the tick back.")}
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
        description={`About ${b.name}. It comes from the DANG team.`}
        confirmLabel="Send message"
        confirmVariant="primary"
        confirmDisabled={text.trim().length < 3 || !subject.trim()}
        loading={message.isPending}
        onCancel={() => setOpen(null)}
        onConfirm={() =>
          message.mutate(
            { id: b.id, channel, subject, body: text },
            { onSuccess: () => done("Message sent", `To ${b.owner.name} · ${CHANNELS.find((c) => c.value === channel)?.label.toLowerCase()}`), onError: fail }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="dir-channel">Send it</FieldLabel>
          <Select id="dir-channel" value={channel} onChange={(e) => setChannel(e.target.value as MessageChannel)} options={CHANNELS} />
        </div>
        <div>
          <FieldLabel htmlFor="dir-subject">Subject</FieldLabel>
          <Input id="dir-subject" value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} />
        </div>
        {textField("Message", undefined, 5000)}
      </DecisionDialog>
    </>
  ) : null;

  return { start, restore: restoreNow, dialogs };
}
