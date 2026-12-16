"use client";

import { Flag, Trash2 } from "lucide-react";
import { useState } from "react";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/stores/toast-store";
import { useReportReasons } from "@/features/settings/hooks/use-settings";
import { REMOVE_REASON_LABEL, WARNINGS_TO_SUSPEND } from "../data/mock";
import { useKeepReply, useRemoveReply, useWarnMember } from "../hooks/use-content";
import type { RemoveReason, Reply } from "../types";
import { ContentConfirm } from "./shared";

type ReasonOption = { value: string; label: string };
/** Used until Settings › Safety's report reasons load (the API also accepts these original codes). */
const FALLBACK: ReasonOption[] = Object.entries(REMOVE_REASON_LABEL).map(([k, label]) => ({ value: k.toUpperCase(), label }));
const ORDINAL = ["first", "second", "third", "fourth", "fifth"];
const first = (name: string) => name.split(" ")[0] ?? name;

/** The reason the members reported it for, when it is one of ours; otherwise the first. */
function reasonFor(r: Reply, options: ReasonOption[]): RemoveReason {
  const x = (r.reportReason ?? "").toLowerCase();
  const hit = x && options.find((o) => o.label.toLowerCase() === x || x.includes(o.label.toLowerCase()));
  return (hit || options[0])?.value ?? "OTHER";
}

/** "This would be her second warning. A third suspends her." */
function warningLine(r: Reply) {
  const next = (r.author.warnings ?? 0) + 1;
  if (next >= WARNINGS_TO_SUSPEND) return `This would be her ${ORDINAL[next - 1] ?? `${next}th`} warning, which suspends her for 7 days.`;
  return `This would be her ${ORDINAL[next - 1]} warning. A ${ORDINAL[WARNINGS_TO_SUSPEND - 1]} suspends her.`;
}

type Open = { kind: "remove" | "warn" | "report"; reply: Reply } | null;

/** Remove (with an optional warning), warn, and the report view for replies. */
export function useReplyActions() {
  const toast = useToastStore((s) => s.push);
  const remove = useRemoveReply();
  const settingsReasons = useReportReasons().data;
  const options: ReasonOption[] = settingsReasons?.length ? settingsReasons.filter((x) => x.isActive).map((x) => ({ value: x.id, label: x.label })) : FALLBACK;
  const warn = useWarnMember();
  const keep = useKeepReply();
  const [open, setOpen] = useState<Open>(null);
  const [reason, setReason] = useState<RemoveReason>("");
  const [warnToo, setWarnToo] = useState(false);
  const r = open?.reply;
  const member = r && r.author.id !== "dang";
  const close = () => setOpen(null);
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: e instanceof Error ? e.message : "Please try again." });

  const start = {
    remove: (reply: Reply) => {
      setReason(reasonFor(reply, options));
      setWarnToo(reply.reported);
      setOpen({ kind: "remove", reply });
    },
    warn: (reply: Reply) => {
      setReason(reasonFor(reply, options));
      setOpen({ kind: "warn", reply });
    },
    report: (reply: Reply) => setOpen({ kind: "report", reply }),
  };

  const doRemove = () =>
    r &&
    remove.mutate(
      { reply: r, reason: member ? reason : undefined, warn: member && warnToo },
      {
        onSuccess: (snapshot) => {
          close();
          toast({
            tone: "success",
            icon: Trash2,
            title: member ? "Reply removed" : "Your reply was removed",
            description: member
              ? snapshot.warned
                ? `${first(r.author.name)} was told why and warned (${ORDINAL[snapshot.warned - 1] ?? snapshot.warned} warning). Written to the action log.`
                : `${first(r.author.name)} was told why. Written to the action log.`
              : undefined,
          });
        },
        onError: fail("Couldn’t remove that reply"),
      }
    );

  const dialogs = (
    <>
      <ContentConfirm
        open={open?.kind === "remove"}
        icon={<Trash2 className="size-5" aria-hidden />}
        iconClassName="bg-danger-soft text-danger"
        title="Remove this reply?"
        cancelLabel="Cancel"
        confirmLabel="Remove reply"
        confirmClassName="bg-danger hover:bg-danger/90"
        loading={remove.isPending}
        onCancel={close}
        onConfirm={doRemove}
      >
        {member ? (
          <>
            It disappears from under the piece for everyone and {first(r.author.name)} is told it was removed. This is a moderation action and it goes in the action log under your name.
            <div className="mt-5 text-left">
              <label htmlFor="remove-reason" className="mb-2 block text-sm font-medium text-ink">
                Reason
              </label>
              <Select id="remove-reason" value={reason} onChange={(e) => setReason(e.target.value)} options={options} />
            </div>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-surface-page/60 px-4 py-3">
              <span>
                <span className="block text-sm font-medium text-ink">Warn her as well</span>
                <span className="block text-xs text-ink-subtle">{warningLine(r)}</span>
              </span>
              <Switch checked={warnToo} onChange={(e) => setWarnToo(e.target.checked)} aria-label="Warn her as well" />
            </label>
          </>
        ) : (
          "It disappears from under the piece for everyone. Members are not told."
        )}
      </ContentConfirm>

      <ContentConfirm
        open={open?.kind === "warn"}
        icon={<Flag className="size-5" aria-hidden />}
        iconClassName="bg-warning-soft text-[#b7791f]"
        title={r ? `Warn ${first(r.author.name)}?` : "Warn this member?"}
        cancelLabel="Cancel"
        confirmLabel="Send the warning"
        loading={warn.isPending}
        onCancel={close}
        onConfirm={() =>
          r &&
          warn.mutate(
            { reply: r, reason },
            {
              onSuccess: (n) => {
                close();
                toast({
                  tone: n >= WARNINGS_TO_SUSPEND ? "error" : "success",
                  icon: Flag,
                  title: n >= WARNINGS_TO_SUSPEND ? `${first(r.author.name)} is suspended for 7 days` : `${first(r.author.name)} was warned`,
                  description: `${ORDINAL[n - 1] ? ORDINAL[n - 1]![0]!.toUpperCase() + ORDINAL[n - 1]!.slice(1) : `${n}th`} warning. Written to the action log.`,
                });
              },
              onError: fail("Couldn’t send the warning"),
            }
          )
        }
      >
        {r && (
          <>
            The reply stays up. She gets a private notice with the reason. {warningLine(r)}
            <div className="mt-5 text-left">
              <label htmlFor="warn-reason" className="mb-2 block text-sm font-medium text-ink">
                Reason
              </label>
              <Select id="warn-reason" value={reason} onChange={(e) => setReason(e.target.value)} options={options} />
            </div>
          </>
        )}
      </ContentConfirm>

      <ContentConfirm
        open={open?.kind === "report"}
        icon={<Flag className="size-5" aria-hidden />}
        iconClassName="bg-warning-soft text-[#b7791f]"
        title="Reported reply"
        cancelLabel="Keep it up"
        confirmLabel="Remove it"
        confirmClassName="bg-danger hover:bg-danger/90"
        loading={keep.isPending}
        onCancel={() =>
          r && r.reported
            ? keep.mutate(r, {
                onSuccess: () => {
                  close();
                  toast({ tone: "success", title: "Report cleared", description: "The reply stays up." });
                },
                onError: fail("Couldn’t clear the report"),
              })
            : close()
        }
        onConfirm={() => r && start.remove(r)}
      >
        {r && (
          <>
            <span className="block rounded-xl border border-line bg-surface-page/60 px-4 py-3 text-left">
              <span className="block text-sm font-medium text-ink">{r.author.name}</span>
              <span className="mt-1 block text-sm text-ink">{r.body}</span>
            </span>
            <span className="mt-3 block">
              Reported for {(r.reportReason ?? "a reason not given").toLowerCase()}
              {r.reportCount && r.reportCount > 1 ? `, by ${r.reportCount === 2 ? "two" : r.reportCount} members` : ", by one member"}. She has {r.author.warnings ? `${r.author.warnings} warning${r.author.warnings === 1 ? "" : "s"}` : "no warnings"} so far. Keeping it clears the report.
            </span>
          </>
        )}
      </ContentConfirm>
    </>
  );

  return { start, dialogs };
}
