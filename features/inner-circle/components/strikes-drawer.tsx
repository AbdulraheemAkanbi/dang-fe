"use client";

import { BellOff, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/features/reminders/hooks/use-starting-soon";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useClearStrikes, useInnerCircleUi, useMemberStrikes, useUnmuteMember } from "../hooks/use-inner-circle";
import type { StrikeConsequence } from "../types";
import { firstName, untilLabel, useCircleMemberActions } from "./member-actions";

const TZ = "Africa/Lagos";
const ORD = ["1st", "2nd", "3rd"];
const CONSEQUENCE: Record<StrikeConsequence, string> = { warning: "Warning sent", muted: "Muted 24 hours", removed: "Removed from circle" };

/** "Yesterday, 10:42 AM" / "Nov 3, 4:15 PM" */
function when(iso: string, now: number) {
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });
  const t = new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });
  const d = day(new Date(iso).getTime());
  if (d === day(now)) return `Today, ${t}`;
  if (d === day(now - 86_400_000)) return `Yesterday, ${t}`;
  return `${new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ })}, ${t}`;
}

/** One member's strikes, opened from Circle Defaulters or the member menu. */
export function StrikesDrawer() {
  const id = useInnerCircleUi((s) => s.strikesFor);
  const close = useInnerCircleUi((s) => s.setStrikesFor);
  return (
    <Dialog open={id !== null} onClose={() => close(null)} label="Member strikes" placement="right" className="w-full max-w-[620px]">
      {id && <Body key={id} id={id} onClose={() => close(null)} />}
    </Dialog>
  );
}

function Body({ id, onClose }: { id: string; onClose: () => void }) {
  const now = useNow(30_000);
  const toast = useToastStore((s) => s.push);
  const { data } = useMemberStrikes(id);
  const clear = useClearStrikes();
  const unmute = useUnmuteMember();
  const actions = useCircleMemberActions();
  const [message, setMessage] = useState("");

  if (!data) return <Skeleton className="m-6 h-96" />;
  const { member: m, strikes, max } = data;
  const first = firstName(m.name);
  const muted = m.mutedUntil && new Date(m.mutedUntil).getTime() > now;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
        <div>
          <h2 className="font-heading text-2xl font-medium">{m.name} · Strikes</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            {strikes.length} of {max} strikes
            {data.resetsAt && ` · resets ${new Date(data.resetsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })}`}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
        <div className="grid grid-cols-3 gap-2" role="progressbar" aria-label="Strikes" aria-valuemin={0} aria-valuemax={max} aria-valuenow={strikes.length}>
          {Array.from({ length: max }, (_, i) => (
            <span key={i} className={cn("h-1.5 rounded-full", i < strikes.length ? (i === 0 ? "bg-[#f0a30a]" : "bg-danger") : "bg-line")} />
          ))}
        </div>

        {muted && (
          <p className="flex items-center gap-2.5 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            <BellOff className="size-4 shrink-0" aria-hidden /> Muted until {untilLabel(m.mutedUntil!, now)}. She can read the circle but can’t post.
          </p>
        )}

        <section>
          <h3 className="text-[15px] font-medium text-ink">History</h3>
          {strikes.length === 0 ? (
            <p className="mt-3 rounded-xl border border-line px-4 py-6 text-center text-sm text-ink-muted">No strikes in the last {data.resetsAt ? "window" : "30 days"}. She’s in good standing.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {strikes.map((s, i) => {
                const n = strikes.length - i;
                return (
                  <li key={s.id} className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className={cn("rounded px-2 py-0.5 font-medium", n === 1 ? "bg-warning-soft text-[#b7791f]" : "bg-danger-soft text-danger")}>{ORD[n - 1] ?? `${n}th`} strike</span>
                      <span className="text-ink-muted">{when(s.at, now)}</span>
                      <span className="ml-auto font-medium text-ink">{CONSEQUENCE[s.consequence]}</span>
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-ink">Rule: {s.rule}</p>
                    <p className="mt-2 rounded-lg bg-surface-page px-3 py-2.5 text-sm text-ink-muted">“{s.quote}”</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div>
          <label htmlFor="strike-note" className="text-[15px] font-medium text-ink">
            Note to member <span className="font-normal text-ink-muted">(optional)</span>
          </label>
          <textarea
            id="strike-note"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={`Hi ${first}, promos belong in Dang Lifestyle. Happy to help you post there!`}
            className="mt-2 block w-full resize-none rounded-xl border border-line px-3.5 py-3 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand-500"
          />
          <p className="mt-1.5 text-xs text-ink-subtle">Sent with whichever action you take below.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-5">
        <Button
          variant="outline"
          disabled={strikes.length === 0 && !muted}
          loading={clear.isPending}
          onClick={() =>
            clear.mutate(
              { id: m.id, message: message.trim() || undefined },
              {
                onSuccess: () => {
                  toast({ tone: "success", title: `${first}’s strikes are cleared`, description: message.trim() ? "Your note was sent to her." : undefined });
                  onClose();
                },
                onError: () => toast({ tone: "error", title: "Couldn’t clear them", description: "Please try again." }),
              }
            )
          }
        >
          Clear strikes
        </Button>
        <span className="flex-1" />
        <Button
          variant="outline"
          disabled={!muted}
          loading={unmute.isPending}
          onClick={() => unmute.mutate(m.id, { onSuccess: () => toast({ tone: "success", title: `${first} can post again`, description: message.trim() ? "Your note was sent to her." : undefined }) })}
        >
          Unmute now
        </Button>
        <Button
          variant="dark"
          onClick={() => actions.askRemove([m])}
        >
          Remove from circle
        </Button>
      </div>
      {actions.dialogs}
    </div>
  );
}
