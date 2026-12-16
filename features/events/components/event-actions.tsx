"use client";

import { BellRing, Download, Play, Tag, XCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldLabel } from "@/components/ui/decision-dialog";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import type { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { bucketOf } from "@/services/events.service";
import { useToastStore } from "@/stores/toast-store";
import { useAddCoupon, useCancelEvent, useCoupons, useEventRecording, useExportAttendees, useRemindEvent, useUpdateCoupon } from "../hooks/use-events";
import type { DangEvent } from "../types";

const area = "block w-full resize-none rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-500";
const input = "h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand-500";
const icon = (I: typeof Tag) => <I className="size-4" aria-hidden />;

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Cancel, remind, watch the recording, export registrations and coupon codes, shared by the event menus. */
export function useEventActions() {
  const push = useToastStore((s) => s.push);
  const cancel = useCancelEvent();
  const remind = useRemindEvent();
  const recording = useEventRecording();
  const exporter = useExportAttendees();
  const [cancelling, setCancelling] = useState<{ e: DangEvent; reason: string; notify: boolean } | null>(null);
  const [reminding, setReminding] = useState<{ e: DangEvent; message: string } | null>(null);
  const [coupons, setCoupons] = useState<DangEvent | null>(null);
  const fail = (title: string) => (err: unknown) => push({ tone: "error", title, description: errorMessage(err) });

  const watch = (e: DangEvent) =>
    recording.mutate(e.id, {
      onSuccess: (url) => (url ? window.open(url, "_blank", "noopener") : push({ tone: "info", title: "No recording yet", description: e.title })),
      onError: (err) => push({ tone: "info", title: "No recording for this event", description: errorMessage(err) }),
    });

  const exportCsv = (e: DangEvent) =>
    exporter.mutate(e.id, {
      onSuccess: (f) => {
        saveFile(f.blob, f.fileName ?? `${e.title.replace(/[^\w]+/g, "-").toLowerCase()}-registrations.csv`);
        push({ tone: "success", title: "Registrations exported", description: e.title });
      },
      onError: fail("Couldn’t export registrations"),
    });

  const items = (e: DangEvent): DropdownMenuItem[] => {
    const b = bucketOf(e);
    const list: DropdownMenuItem[] = [];
    if (b === "upcoming" || b === "live") list.push({ id: "remind", label: "Send a reminder", icon: icon(BellRing), onSelect: () => setReminding({ e, message: "" }) });
    if (b === "past") list.push({ id: "watch", label: "Watch recording", icon: icon(Play), onSelect: () => watch(e) });
    if (b !== "drafts") list.push({ id: "export", label: "Export registrations", icon: icon(Download), onSelect: () => exportCsv(e) });
    if (e.price > 0 && b !== "past" && b !== "cancelled") list.push({ id: "coupons", label: "Coupon codes", icon: icon(Tag), onSelect: () => setCoupons(e) });
    if (b === "upcoming") list.push({ id: "cancel", label: "Cancel event", tone: "danger", divider: true, icon: icon(XCircle), onSelect: () => setCancelling({ e, reason: "", notify: true }) });
    return list;
  };

  const dialogs = (
    <>
      <ConfirmDialog
        open={cancelling !== null}
        title={`Cancel “${cancelling?.e.title ?? ""}”?`}
        description="Everyone registered is told it’s cancelled. Refunds are handled in Payments."
        confirmLabel="Cancel event"
        cancelLabel="Keep it"
        loading={cancel.isPending}
        confirmDisabled={(cancelling?.reason.trim().length ?? 0) < 3}
        onCancel={() => setCancelling(null)}
        onConfirm={() =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.e.id, reason: cancelling.reason, notify: cancelling.notify },
            {
              onSuccess: () => {
                push({ tone: "success", title: "Event cancelled", description: cancelling.e.title });
                setCancelling(null);
              },
              onError: fail("Couldn’t cancel the event"),
            }
          )
        }
      >
        {cancelling && (
          <div className="space-y-3 text-left">
            <div>
              <FieldLabel htmlFor="ev-cancel-reason">Reason (attendees see it)</FieldLabel>
              <textarea id="ev-cancel-reason" rows={2} maxLength={500} value={cancelling.reason} onChange={(ev) => setCancelling({ ...cancelling, reason: ev.target.value })} className={area} placeholder="e.g. The venue is unavailable. We’ll share a new date soon." />
            </div>
            <label className="flex items-center justify-between gap-3 text-sm text-ink">
              Tell everyone registered
              <Switch checked={cancelling.notify} onChange={(ev) => setCancelling({ ...cancelling, notify: ev.target.checked })} />
            </label>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={reminding !== null}
        tone="primary"
        title={`Remind everyone registered for “${reminding?.e.title ?? ""}”?`}
        description={`${reminding?.e.registrations ?? 0} people get a notification now.`}
        confirmLabel="Send reminder"
        loading={remind.isPending}
        onCancel={() => setReminding(null)}
        onConfirm={() =>
          reminding &&
          remind.mutate(
            { id: reminding.e.id, message: reminding.message },
            {
              onSuccess: () => {
                push({ tone: "success", title: "Reminder sent", description: reminding.e.title });
                setReminding(null);
              },
              onError: fail("Couldn’t send the reminder"),
            }
          )
        }
      >
        {reminding && (
          <textarea rows={2} maxLength={300} value={reminding.message} onChange={(ev) => setReminding({ ...reminding, message: ev.target.value })} aria-label="Reminder message" placeholder="Add a short message (optional)" className={area} />
        )}
      </ConfirmDialog>

      <CouponsDialog event={coupons} onClose={() => setCoupons(null)} />
    </>
  );

  const askCancel = (e: DangEvent) => setCancelling({ e, reason: "", notify: true });
  return { items, dialogs, watch, exportCsv, askCancel };
}

function CouponsDialog({ event, onClose }: { event: DangEvent | null; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const { data, isPending, error } = useCoupons(event?.id ?? null);
  const add = useAddCoupon();
  const update = useUpdateCoupon();
  const [draft, setDraft] = useState({ code: "", kind: "percent" as "percent" | "amount", value: "", maxUses: "", expiresAt: "" });
  const value = Number(draft.value);
  const ready = /^[A-Za-z0-9_-]{3,30}$/.test(draft.code.trim()) && value > 0 && (draft.kind === "amount" || value <= 100);

  const submit = () => {
    if (!event || !ready) return;
    add.mutate(
      {
        id: event.id,
        coupon: {
          code: draft.code,
          kind: draft.kind,
          value,
          maxUses: draft.maxUses ? Number(draft.maxUses) : undefined,
          expiresAt: draft.expiresAt ? new Date(`${draft.expiresAt}T23:59:59`).toISOString() : undefined,
        },
      },
      {
        onSuccess: () => {
          push({ tone: "success", title: `${draft.code.toUpperCase()} added` });
          setDraft({ code: "", kind: draft.kind, value: "", maxUses: "", expiresAt: "" });
        },
        onError: (e) => push({ tone: "error", title: "Couldn’t add the code", description: errorMessage(e) }),
      }
    );
  };

  return (
    <Dialog open={event !== null} onClose={onClose} label="Coupon codes" placement="right" className="w-full max-w-[520px]">
      <DialogHeader title="Coupon codes" onClose={onClose} />
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        <p className="text-sm text-ink-muted">{event?.title}</p>
        {isPending ? (
          <Skeleton className="h-24" />
        ) : error ? (
          <p className="text-sm text-danger">{errorMessage(error)}</p>
        ) : data?.length === 0 ? (
          <p className="text-sm text-ink-muted">No codes yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {data?.map((c) => (
              <li key={c.id} className={cn("flex items-center gap-3 px-4 py-3", !c.active && "opacity-60")}>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-sm font-medium text-ink">{c.code}</span>
                  <span className="block text-xs text-ink-muted">
                    {c.kind === "percent" ? `${c.value}% off` : `₦${c.value.toLocaleString("en-NG")} off`} · used {c.used}
                    {c.maxUses ? ` of ${c.maxUses}` : ""}
                    {c.expiresAt ? ` · ends ${new Date(c.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}
                  </span>
                </span>
                <Switch
                  aria-label={c.active ? `Switch ${c.code} off` : `Switch ${c.code} on`}
                  checked={c.active}
                  onChange={(ev) =>
                    event &&
                    update.mutate({ id: event.id, couponId: c.id, patch: { isActive: ev.target.checked } }, { onError: (e) => push({ tone: "error", title: "Couldn’t change the code", description: errorMessage(e) }) })
                  }
                />
              </li>
            ))}
          </ul>
        )}

        <form
          className="space-y-3 rounded-xl border border-line p-4"
          onSubmit={(ev) => {
            ev.preventDefault();
            submit();
          }}
        >
          <h3 className="text-sm font-medium text-ink">Add a code</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="cp-code">Code</FieldLabel>
              <input id="cp-code" className={cn(input, "uppercase")} maxLength={30} value={draft.code} onChange={(ev) => setDraft({ ...draft, code: ev.target.value })} placeholder="DANG20" />
            </div>
            <div>
              <FieldLabel htmlFor="cp-kind">Discount</FieldLabel>
              <Select id="cp-kind" value={draft.kind} onChange={(ev) => setDraft({ ...draft, kind: ev.target.value as "percent" | "amount" })} options={[{ value: "percent", label: "Percent off" }, { value: "amount", label: "Naira off" }]} />
            </div>
            <div>
              <FieldLabel htmlFor="cp-value">{draft.kind === "percent" ? "Percent" : "Amount (₦)"}</FieldLabel>
              <input id="cp-value" inputMode="numeric" className={input} value={draft.value} onChange={(ev) => setDraft({ ...draft, value: ev.target.value.replace(/[^\d]/g, "") })} />
            </div>
            <div>
              <FieldLabel htmlFor="cp-max">Use limit (optional)</FieldLabel>
              <input id="cp-max" inputMode="numeric" className={input} value={draft.maxUses} onChange={(ev) => setDraft({ ...draft, maxUses: ev.target.value.replace(/[^\d]/g, "") })} />
            </div>
            <div className="col-span-2">
              <FieldLabel htmlFor="cp-ends">Ends on (optional)</FieldLabel>
              <input id="cp-ends" type="date" className={input} value={draft.expiresAt} onChange={(ev) => setDraft({ ...draft, expiresAt: ev.target.value })} />
            </div>
          </div>
          <Button type="submit" disabled={!ready} loading={add.isPending}>
            Add code
          </Button>
        </form>
      </div>
    </Dialog>
  );
}
