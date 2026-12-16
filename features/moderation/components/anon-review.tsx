"use client";

import { CircleCheck, Clock, Eye, EyeOff, FileText, LifeBuoy, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { moderationService } from "@/services/moderation.service";
import { useAnonPost, useModerators } from "../hooks/use-moderation";
import type { AnonMark } from "../types";
import { useAnonActions } from "./anon-dialogs";
import { AnonFlagTag } from "./anon-screen";
import { BackLink } from "./report-case";
import { timeAgo } from "./shared";
import { PROMISE_HOURS, ref, REJECT_REASON_LABEL } from "../data/labels";

const BACK = { href: "/community/moderation/anonymous", label: "Anonymous queue" };

function Panel({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium text-ink">{title}</h2>
        {aside}
      </div>
      <div className="p-5">{children}</div>
    </Card>
  );
}

const MARK_STYLE: Record<AnonMark["kind"], { Icon: typeof Eye; cls: string }> = {
  safety: { Icon: LifeBuoy, cls: "bg-[#fdf0e3] text-[#c2701f]" },
  spam: { Icon: ShieldAlert, cls: "bg-surface-page text-ink-muted" },
  clear: { Icon: CircleCheck, cls: "bg-success-soft text-success" },
};

/** "22 minutes", "1 hour 40 minutes". */
function waited(minutes: number) {
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} ${h === 1 ? "hour" : "hours"}${m ? ` ${m} ${m === 1 ? "minute" : "minutes"}` : ""}`;
}

export function AnonReviewScreen({ id }: { id: string }) {
  const router = useRouter();
  const { data: p, isPending, isError } = useAnonPost(id);
  const actions = useAnonActions();
  const mods = useModerators();

  if (isError)
    return (
      <div className="space-y-4">
        <BackLink {...BACK} />
        <Card className="p-10 text-center text-sm text-ink-muted">This post doesn’t exist.</Card>
      </div>
    );
  if (isPending || !p)
    return (
      <div className="space-y-6">
        <BackLink {...BACK} />
        <Skeleton className="h-16 w-1/2" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );

  const now = p.now;
  const mins = Math.max(0, Math.round((now - new Date(p.submittedAt).getTime()) / 60_000));
  const promise = PROMISE_HOURS * 60;
  const left = promise - mins;
  const waiting = p.status === "waiting";
  const words = p.text.trim().split(/\s+/).length;
  /** After a decision, move on to the next post, or back to the (now empty) queue. */
  const advance = async () => {
    const next = await moderationService.nextAnon(p.id);
    router.push(next ? `/community/moderation/anonymous/${next}` : BACK.href);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink {...BACK} />
        <div className="flex gap-2">
          <Button variant="outline" disabled={!p.previousId} onClick={() => p.previousId && router.push(`/community/moderation/anonymous/${p.previousId}`)}>
            Previous
          </Button>
          <Button variant="outline" disabled={!p.nextId} onClick={() => p.nextId && router.push(`/community/moderation/anonymous/${p.nextId}`)}>
            Next waiting
          </Button>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-[30px] font-medium">{ref(p)}</h1>
          {p.flag && <AnonFlagTag flag={p.flag} />}
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          Submitted {timeAgo(p.submittedAt, now).toLowerCase()} to {p.space}
          {waiting && p.position > 0 && ` · ${p.position} of ${p.waitingTotal} waiting`}
        </p>
      </div>

      {!waiting && (
        <div className={cn("flex items-center gap-3 rounded-xl px-4 py-3 text-sm", p.status === "approved" ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
          {p.status === "approved" ? <CircleCheck className="size-4 shrink-0" aria-hidden /> : <Trash2 className="size-4 shrink-0" aria-hidden />}
          <span>
            {p.status === "approved" ? "Approved and live" : "Rejected"} {p.decidedAt && timeAgo(p.decidedAt, now).toLowerCase()} by {mods.find(p.decidedById)?.short === "You" ? "you" : (mods.find(p.decidedById)?.short ?? "a moderator")}
            {p.rejectReason && `. She was told: ${REJECT_REASON_LABEL[p.rejectReason]}.`}
          </span>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 text-sm text-ink-muted">
              <span className="flex items-center gap-2">
                <Eye className="size-4" aria-hidden /> {waiting ? "Exactly as it would appear in the feed" : "As it appears in the feed"}
              </span>
              <span className={cn("rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", p.status === "approved" ? "bg-success-soft text-success" : "bg-surface-page text-ink-muted")}>
                {p.status === "approved" ? "Live" : p.status === "rejected" ? "Never published" : "Not live yet"}
              </span>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-surface-page text-ink-subtle" aria-hidden>
                  <EyeOff className="size-4" />
                </span>
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    Anonymous Sister
                    <span className="rounded bg-surface-page px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">Identity hidden</span>
                  </p>
                  <p className="text-xs text-ink-subtle">Posted to {p.space}</p>
                </div>
              </div>
              <p className="mt-4 text-[15px] leading-7 text-ink">{p.text}</p>
              <p className="mt-4 flex items-center gap-3 text-xs text-ink-subtle">
                <span className="rounded bg-success-soft px-2 py-0.5 font-medium text-success">{p.space}</span>
                {words} words
              </p>
            </div>
          </Card>

          <Panel title="Why this one is marked" aside={<span className="text-xs text-ink-subtle">Automatic</span>}>
            <ul className="space-y-4">
              {p.marks.map((m) => {
                const s = MARK_STYLE[m.kind];
                return (
                  <li key={m.title} className="flex gap-3">
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", s.cls)}>
                      <s.Icon className="size-4" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-ink">{m.title}</span>
                      <span className="block text-xs leading-5 text-ink-subtle">{m.detail}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title="What you can do">
            {waiting ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Button size="lg" leftIcon={<CircleCheck className="size-4" aria-hidden />} onClick={() => actions.start.approve([p], advance)}>
                  Approve and publish
                </Button>
                <Button size="lg" variant="outline" leftIcon={<Trash2 className="size-4" aria-hidden />} onClick={() => actions.start.reject([p], advance)}>
                  Reject
                </Button>
                <Button size="lg" variant="outline" className="sm:col-span-2" disabled={Boolean(p.resourcesSentAt)} leftIcon={<LifeBuoy className="size-4" aria-hidden />} onClick={() => actions.start.resources(p)}>
                  {p.resourcesSentAt ? `Resources sent ${timeAgo(p.resourcesSentAt, now).toLowerCase()}` : "Send her the crisis resources"}
                </Button>
                <p className="text-xs text-ink-subtle sm:col-span-2">
                  Sending resources does not approve or reject the post. It reaches her without telling you who she is, and it is recorded.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                This post has been decided. {p.status === "approved" ? "If it causes a problem now, members can report it like any other post." : "She can write a new one, which comes back through this queue."}
              </p>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="What you can see">
            <ul className="space-y-4">
              {[
                { Icon: FileText, cls: "bg-surface-page text-ink-muted", t: "The post", d: "The whole text, and which Space it is for" },
                { Icon: Clock, cls: "bg-surface-page text-ink-muted", t: "When it arrived", d: "And how long it has been waiting" },
                { Icon: EyeOff, cls: "bg-danger-soft text-danger", t: "Not who wrote it", d: "Not her name, her handle, her avatar or her history" },
              ].map(({ Icon, cls, t, d }) => (
                <li key={t} className="flex gap-3">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", cls)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-ink">{t}</span>
                    <span className="block text-xs text-ink-subtle">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="If you must know who">
            <p className="text-sm leading-6 text-ink-muted">
              Unmasking is for immediate risk to life and nothing else. Ifedayo is emailed within the minute, it is in the audit log permanently under your name, and the member is never told.
            </p>
            {p.unmasked ? (
              <p className="mt-4 flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-xs font-medium text-danger">
                <TriangleAlert className="size-4" aria-hidden /> Already unmasked. The record is in the action log.
              </p>
            ) : (
              <Button variant="danger" size="lg" className="mt-4 w-full" onClick={() => actions.start.unmask(p)}>
                Unmask this member
              </Button>
            )}
          </Panel>

          {waiting && (
            <Panel title="The promise">
              <p className="text-sm leading-6 text-ink-muted">
                Anonymous posts go live within {PROMISE_HOURS} hours. This one has been waiting {waited(mins)}
                {left <= 0 && ", which is past the promise"}.
              </p>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-page" role="progressbar" aria-label="Time used of the promise" aria-valuemin={0} aria-valuemax={promise} aria-valuenow={Math.min(mins, promise)}>
                <div className={cn("h-full rounded-full", left <= 60 ? "bg-danger" : left <= 120 ? "bg-warning" : "bg-success")} style={{ width: `${Math.max(3, Math.min(100, (mins / promise) * 100))}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs">
                <span className="text-ink-subtle">{shortWait(mins)} in</span>
                <span className={cn("font-medium", left <= 60 ? "text-danger" : "text-success")}>{left > 0 ? `${shortWait(left)} left` : `${shortWait(-left)} over`}</span>
              </div>
            </Panel>
          )}
        </div>
      </div>
      {actions.dialogs}
    </div>
  );
}

/** "22 min", "5h 38m". */
function shortWait(m: number) {
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
