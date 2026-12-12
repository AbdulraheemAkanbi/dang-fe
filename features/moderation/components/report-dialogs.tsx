"use client";

import { Ban } from "lucide-react";
import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useActOnReport, useAssignToMe, useLiftSuspension, useReasonOptions } from "../hooks/use-moderation";
import type { Report, ReportOutcome } from "../types";
import { ActionDialog, FieldLabel, firstName } from "./shared";
import { ref, WHY_OPTIONS } from "../data/labels";

const LENGTHS = [
  { id: "24h", label: "24 hours", hours: 24 },
  { id: "7d", label: "7 days", hours: 168 },
  { id: "30d", label: "30 days", hours: 720 },
  { id: "custom", label: "Custom", hours: 0 },
] as const;
type LengthId = (typeof LENGTHS)[number]["id"];

const ORDINAL = ["first", "second", "third", "fourth", "fifth"];

function defaultMessage(action: ReportOutcome, r: Report, lengthLabel = "7 days"): string {
  const where = r.place === "Profile" ? "your profile" : r.place === "Direct message" ? "a direct message" : r.place;
  switch (action) {
    case "warned":
      return `Your ${r.kind} in ${where} broke a community rule (${r.reason.replace("_", " ")}). Take it down or edit it. If it happens again your account will be suspended.`;
    case "suspended":
      return `You are suspended for ${lengthLabel} for a ${r.reason.replace("_", " ")} report that was upheld. You can still read everything. Reply to this message if you think we got it wrong.`;
    case "removed":
      return `Your ${r.kind} was removed because it broke a community rule (${r.reason.replace("_", " ")}). You can post about your experience without naming anyone.`;
    default:
      return "";
  }
}

interface Open {
  action: ReportOutcome;
  report: Report;
}

/** State + dialogs for acting on a report; used by the Reports table and the case page. */
export function useReportActions() {
  const toast = useToastStore((s) => s.push);
  const act = useActOnReport();
  const lift = useLiftSuspension();
  const assign = useAssignToMe();
  const [open, setOpen] = useState<Open | null>(null);
  const [why, setWhy] = useState("");
  /** Settings › Safety reason id; "" = the one that fits the case. */
  const [reasonId, setReasonId] = useState("");
  const reasons = useReasonOptions();
  /** The API refuses these actions without a Settings › Safety reason. */
  const noReason = !reasons.options.length;
  const [message, setMessage] = useState("");
  const [length, setLength] = useState<LengthId>("7d");
  const [customDays, setCustomDays] = useState("14");
  const [confirmText, setConfirmText] = useState("");

  const start = (action: ReportOutcome, report: Report) => {
    setOpen({ action, report });
    setWhy(WHY_OPTIONS[action][0] ?? "");
    setReasonId("");
    setMessage(defaultMessage(action, report));
    setLength("7d");
    setCustomDays("14");
    setConfirmText("");
  };
  const close = () => setOpen(null);

  const custom = Number(customDays);
  const customValid = Number.isInteger(custom) && custom >= 1 && custom <= 365;
  const hours = length === "custom" ? (customValid ? custom * 24 : 0) : (LENGTHS.find((l) => l.id === length)?.hours ?? 0);
  const lengthLabel = length === "custom" ? `${customValid ? custom : "?"} ${custom === 1 ? "day" : "days"}` : (LENGTHS.find((l) => l.id === length)?.label ?? "");

  const submit = () => {
    if (!open) return;
    const { action, report: r } = open;
    act.mutate(
      {
        id: r.id,
        input: {
          action,
          why,
          reasonId: action === "dismissed" ? undefined : reasonId || reasons.match(r.reasonLabel, why),
          message: message.trim(),
          hours: action === "suspended" ? hours : undefined,
        },
      },
      {
        onSuccess: () => {
          setOpen(null);
          const name = r.author.name;
          const memberId = r.author.memberId;
          if (action === "suspended")
            toast({
              tone: "warning",
              title: "Member suspended",
              description: `${name}, ${lengthLabel}, logged`,
              // The API lifts suspensions on the member, so Undo needs her id.
              action: memberId ? {
                label: "Undo",
                onClick: () =>
                  void lift
                    .mutateAsync(memberId)
                    .then(() => toast({ tone: "info", title: "Suspension undone", description: `${name} can post again. Both actions are in the log.` }))
                    .catch(() => toast({ tone: "error", title: "Couldn’t undo", description: "Please try again." })),
              } : undefined,
            });
          else if (action === "removed")
            toast({ tone: "success", title: `${r.kind === "post" ? "Post" : "Content"} removed`, description: `${r.place}, ${r.reporters.length} ${r.reporters.length === 1 ? "reporter" : "reporters"} told` });
          else if (action === "warned") toast({ tone: "success", title: "Warning sent", description: `${name}, logged` });
          else if (action === "banned") toast({ tone: "error", icon: Ban, title: "Member banned", description: `${name}, permanent, logged` });
          else toast({ tone: "success", title: "Report dismissed", description: `${ref(r)}, reporters told` });
        },
        onError: (e) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." }),
      }
    );
  };

  const assignToMe = (r: Report) =>
    assign.mutate([r.id], {
      onSuccess: (n) => toast({ tone: "success", title: n ? "Assigned to you" : "Already yours", description: ref(r) }),
      onError: () => toast({ tone: "error", title: "Couldn’t assign", description: "Please try again." }),
    });

  const r = open?.report;
  const name = r ? firstName(r.author.name) : "";
  const full = r?.author.name ?? "";
  const warnings = r ? r.prior.filter((p) => p.kind === "warned").length : 0;
  const whySelect = (
    <>
      {open && open.action !== "dismissed" && (
        <div>
          <FieldLabel htmlFor="mod-reason">Reason</FieldLabel>
          <Select
            id="mod-reason"
            value={reasonId || reasons.match(r?.reasonLabel, why)}
            onChange={(e) => setReasonId(e.target.value)}
            options={reasons.options}
            disabled={!reasons.options.length}
          />
          <p className="mt-1.5 text-xs text-ink-subtle">
            {reasons.options.length || reasons.loading ? "From Settings › Safety. The member is told this reason." : "Add report reasons in Settings › Safety first."}
          </p>
        </div>
      )}
      <div>
        <FieldLabel htmlFor="mod-why">Why</FieldLabel>
        <Select id="mod-why" value={why} onChange={(e) => setWhy(e.target.value)} options={(open ? WHY_OPTIONS[open.action] : []).map((w) => ({ value: w, label: w }))} />
      </div>
    </>
  );
  const messageField = (label: string, placeholder?: string, required = false) => (
    <div>
      <FieldLabel htmlFor="mod-message">{label}</FieldLabel>
      <Textarea id="mod-message" rows={3} value={message} placeholder={placeholder} required={required} onChange={(e) => setMessage(e.target.value)} />
    </div>
  );
  const common = { loading: act.isPending, onCancel: close, onConfirm: submit };

  const dialogs = (
    <>
      <ActionDialog
        {...common}
        open={open?.action === "warned"}
        action="warn"
        title={`Warn ${full}`}
        description={`She gets a message explaining what happened and which rule it touched. It is her ${ORDINAL[warnings] ?? `${warnings + 1}th`} warning, and it stays on the account.`}
        confirmLabel="Send the warning"
        confirmDisabled={noReason || !message.trim()}
      >
        {whySelect}
        {messageField("What she will read")}
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.action === "suspended"}
        action="suspend"
        title={`Suspend ${full}`}
        description="She keeps her membership and her billing continues. She will see a banner telling her when it ends."
        confirmLabel={`Suspend for ${lengthLabel}`}
        confirmDisabled={noReason || !hours || !message.trim()}
      >
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink">How long</legend>
          <div className="grid grid-cols-4 gap-2">
            {LENGTHS.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={length === l.id}
                onClick={() => {
                  setLength(l.id);
                  if (r) setMessage(defaultMessage("suspended", r, l.id === "custom" ? `${customDays} days` : l.label));
                }}
                className={cn(
                  "h-10 rounded-lg border text-sm",
                  length === l.id ? "border-brand-500 bg-brand-50 font-medium text-brand-500 ring-1 ring-brand-500" : "border-line text-ink-muted hover:bg-surface-page"
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
          {length === "custom" && (
            <div className="mt-2 flex items-center gap-2">
              <Input
                aria-label="Number of days"
                inputMode="numeric"
                className="h-10 w-24"
                value={customDays}
                invalid={!customValid}
                onChange={(e) => {
                  setCustomDays(e.target.value);
                  if (r) setMessage(defaultMessage("suspended", r, `${e.target.value} days`));
                }}
              />
              <span className="text-sm text-ink-muted">days (1 to 365)</span>
            </div>
          )}
          <p className="mt-2 text-xs text-ink-subtle">She can read everything during a suspension, she just cannot post, reply or message.</p>
        </fieldset>
        {whySelect}
        {messageField("What she will read")}
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.action === "banned"}
        action="ban"
        title={`Ban ${full} permanently?`}
        description="Her membership ends today, billing stops, and she loses access to every space, circle and course. Her posts stay unless you remove them separately. This is not reversible from here."
        confirmLabel="Ban this member"
        confirmVariant="danger"
        confirmDisabled={noReason || confirmText.trim().toUpperCase() !== "BAN"}
      >
        {whySelect}
        <div>
          <FieldLabel htmlFor="mod-ban">Type BAN to confirm</FieldLabel>
          <Input id="mod-ban" autoComplete="off" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
        </div>
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.action === "removed"}
        action="remove"
        title={`Remove this ${r?.kind ?? "post"}?`}
        description={
          r
            ? `It disappears from ${r.place === "Profile" ? "the profile" : r.place}${r.replies ? ` along with its ${r.replies} replies` : ""}. ${name} is told it was removed and why. The ${r.reporters.length === 1 ? "member" : `${r.reporters.length} members`} who reported it ${r.reporters.length === 1 ? "is" : "are"} told it was dealt with.`
            : ""
        }
        confirmLabel={`Remove the ${r?.kind ?? "post"}`}
        confirmVariant="danger"
        confirmDisabled={noReason || !message.trim()}
      >
        {whySelect}
        {messageField("What she will read")}
      </ActionDialog>

      <ActionDialog
        {...common}
        open={open?.action === "dismissed"}
        action="dismiss"
        title="Dismiss this report?"
        description={
          r
            ? `The ${r.kind} stays up and nothing happens to ${name}. The ${r.reporters.length === 1 ? "member" : `${r.reporters.length} members`} who reported it ${r.reporters.length === 1 ? "is" : "are"} told a human looked and found nothing wrong.`
            : ""
        }
        confirmLabel="Dismiss the report"
      >
        {whySelect}
        {messageField("Note for the log", "Heated but within the rules. No names were verified either way. Watch the replies.")}
      </ActionDialog>
    </>
  );

  return { start, assignToMe, dialogs };
}
