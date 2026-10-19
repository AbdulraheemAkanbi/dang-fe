"use client";

import { Copy, X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { PLANS } from "../data/mock";
import { useChangePlan, useSetMemberStatus, useWarnMember } from "../hooks/use-members";
import type { Member, PlanId } from "../types";
import { monthYear } from "./shared";

type MemberLike = Pick<Member, "id" | "name" | "status">;

/** Suspend (or reactivate, when already suspended). */
export function SuspendDialog({ member, onClose }: { member: MemberLike | null; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const setStatus = useSetMemberStatus();
  const suspended = member?.status === "suspended";
  return (
    <ConfirmDialog
      open={Boolean(member)}
      title={suspended ? `Reactivate ${member?.name}?` : `Suspend ${member?.name}?`}
      description={
        suspended
          ? "They'll regain access to the app, spaces and events straight away."
          : "They'll be signed out and lose access to the app, spaces and events until reactivated. Their billing is paused."
      }
      confirmLabel={suspended ? "Reactivate account" : "Suspend account"}
      tone={suspended ? "primary" : "danger"}
      loading={setStatus.isPending}
      onCancel={onClose}
      onConfirm={() =>
        member &&
        setStatus.mutate(
          { id: member.id, status: suspended ? "active" : "suspended" },
          {
            onSuccess: () => {
              push({ tone: "success", title: suspended ? `${member.name} reactivated` : `${member.name} suspended` });
              onClose();
            },
            onError: () => push({ tone: "error", title: "Couldn't update the account" }),
          }
        )
      }
    />
  );
}

export function WarnDialog({ member, onClose }: { member: MemberLike | null; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const warn = useWarnMember();
  const [reason, setReason] = useState("");
  const tooShort = reason.trim().length < 10;
  return (
    <ConfirmDialog
      open={Boolean(member)}
      title={`Send a warning to ${member?.name}`}
      description="They'll receive this in-app and by email, and the account will be marked as flagged."
      confirmLabel="Send warning"
      tone="danger"
      loading={warn.isPending}
      confirmDisabled={tooShort}
      onCancel={() => {
        setReason("");
        onClose();
      }}
      onConfirm={() =>
        member &&
        warn.mutate(
          { id: member.id, reason: reason.trim() },
          {
            onSuccess: () => {
              push({ tone: "success", title: "Warning sent" });
              setReason("");
              onClose();
            },
          }
        )
      }
    >
      <label className="mt-4 block text-[13px] font-medium" htmlFor="warn-reason">
        Reason
      </label>
      <Textarea id="warn-reason" rows={3} className="mt-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Repeated self-promotion in #general after a reminder" />
      <p className="mt-1 text-xs text-ink-subtle">At least 10 characters.</p>
    </ConfirmDialog>
  );
}

function priceLine(plan: PlanId): { main: string; sub: string; period: string } {
  const p = PLANS[plan];
  if (p.price === 0) return { main: "Free", sub: "No billing", period: "" };
  if (p.interval === "year") return { main: formatMoney(p.price, "NGN"), sub: `${formatMoney(Math.round(p.price / 12), "NGN")}/mo · Billed annually`, period: "/yr" };
  return { main: formatMoney(p.price, "NGN"), sub: "Billed monthly", period: "/mo" };
}

export function ChangeMembershipDrawer({
  member,
  onClose,
}: {
  member: Pick<Member, "id" | "name" | "plan" | "avatarUrl" | "joinedAt"> | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(member)} onClose={onClose} label="Change membership" placement="right" className="max-w-[600px]">
      {member && <ChangeBody member={member} onClose={onClose} />}
    </Dialog>
  );
}

function ChangeBody({ member, onClose }: { member: Pick<Member, "id" | "name" | "plan" | "avatarUrl" | "joinedAt">; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const change = useChangePlan();
  const [plan, setPlan] = useState<PlanId>(member.plan);
  const first = member.name.split(" ")[0];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <h2 className="text-xl font-medium">Change Membership</h2>
          <p className="mt-1 text-sm text-ink-muted">Choose a new plan for {member.name}.</p>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-6">
        <div className="flex items-center gap-4">
          <Avatar name={member.name} src={member.avatarUrl} className="size-14" />
          <div className="flex-1">
            <p className="text-lg font-medium">{member.name}</p>
            <p className="text-sm text-ink-muted">Member since {monthYear(member.joinedAt, true)}</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-ink-muted">Current Plan:</p>
            <Badge tone="violet" className="mt-1 uppercase">{PLANS[member.plan].name}</Badge>
          </div>
        </div>
        <div role="radiogroup" aria-label="Plans" className="space-y-4">
          {(["baby", "boss", "leader", "free"] as PlanId[]).map((id) => {
            const p = PLANS[id];
            const price = priceLine(id);
            const checked = plan === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => setPlan(id)}
                className={cn(
                  "flex w-full items-center gap-4 rounded-xl border p-5 text-left transition-colors",
                  checked ? "border-brand-500 bg-brand-50/40 ring-1 ring-brand-500" : "border-line hover:border-brand-200"
                )}
              >
                <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", checked ? "border-brand-500" : "border-gray-300")}>
                  {checked && <span className="size-2.5 rounded-full bg-brand-500" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-lg">
                    {p.name}
                    {id === member.plan && <Badge tone="success">Current</Badge>}
                  </span>
                  <span className="mt-1 block text-xs text-ink-muted">{p.description}</span>
                </span>
                <span className="text-right">
                  <span className="block text-xs text-ink-subtle">{p.price ? (p.interval === "year" ? "Yearly" : "Monthly") : ""}</span>
                  <span className="text-xl font-medium">{price.main}</span>
                  <span className="text-xs text-ink-muted">{price.period}</span>
                  <span className="block text-[11px] text-ink-subtle">{price.sub}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="rounded-lg bg-brand-50/60 p-4 text-sm text-ink-muted">
          The membership will change immediately. Prorated charges or credits will be applied to {first}&apos;s next invoice.
        </p>
      </div>
      <footer className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="dark"
          disabled={plan === member.plan}
          loading={change.isPending}
          onClick={() =>
            change.mutate(
              { id: member.id, plan },
              {
                onSuccess: () => {
                  push({ tone: "success", title: `${first} is now on ${PLANS[plan].name}` });
                  onClose();
                },
                onError: () => push({ tone: "error", title: "Couldn't change the plan" }),
              }
            )
          }
        >
          Confirm change
        </Button>
      </footer>
    </div>
  );
}

export function RecoveryCodesDialog({ codes, open, onClose }: { codes: string[]; open: boolean; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  return (
    <Dialog open={open} onClose={onClose} label="Recovery codes" placement="center">
      <DialogHeader title="Recovery codes" description="Each code can be used once. Share them only with the verified account owner." onClose={onClose} />
      <ul className="grid grid-cols-2 gap-2 px-6 py-5 font-mono text-sm">
        {codes.map((c) => (
          <li key={c} className="rounded-md bg-surface-page px-3 py-2 text-center">
            {c}
          </li>
        ))}
      </ul>
      <footer className="flex justify-end gap-3 border-t border-line px-6 py-4">
        <Button
          variant="outline"
          leftIcon={<Copy className="size-4" aria-hidden />}
          onClick={() =>
            navigator.clipboard.writeText(codes.join("\n")).then(
              () => push({ tone: "success", title: "Codes copied" }),
              () => push({ tone: "error", title: "Couldn't copy" })
            )
          }
        >
          Copy all
        </Button>
        <Button variant="dark" onClick={onClose}>
          Done
        </Button>
      </footer>
    </Dialog>
  );
}
