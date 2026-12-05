"use client";

import { CURRENT_ADMIN } from "@/config/current-admin";
import { ArrowLeft, ArrowRight, CircleCheck, Flag, MessageCircle, User } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { PlanBadge } from "@/features/members/components/shared";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { ME_ID, MODERATORS, PRIORITY_LABEL, REASON_LABEL } from "../data/mock";
import { useReport, useUpdateReport } from "../hooks/use-moderation";
import type { Priority, PriorRecord, Report, ReportOutcome, TimelineEntry } from "../types";
import { useReportActions } from "./report-dialogs";
import { ActionRow, clock, dateLong, firstName, KindPill, PRIORITY_DOT, PriorityBadge, ReportStatusBadge, timeAgo } from "./shared";

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {aside && <span className="text-xs text-ink-subtle">{aside}</span>}
      </div>
      <div className="px-5 py-4">{children}</div>
    </Card>
  );
}

export function Timeline({ items, now }: { items: TimelineEntry[]; now: number }) {
  return (
    <ol className="space-y-5">
      {items.map((t, i) => (
        <li key={t.id} className="relative flex gap-3">
          <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", i === 0 || t.accent ? "bg-brand-500" : "bg-line")} />
          <div>
            <p className="text-sm font-medium text-ink">{t.label}</p>
            <p className="text-xs text-ink-subtle">
              {clock(t.at, now)}
              {t.detail && ` · ${t.detail}`}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const PRIOR: Record<PriorRecord["kind"], { label: string; tone: "neutral" | "success" | "warning" | "danger" }> = {
  warned: { label: "Warned", tone: "neutral" },
  dismissed: { label: "Report dismissed", tone: "success" },
  suspended: { label: "Suspended", tone: "warning" },
  removed: { label: "Content removed", tone: "danger" },
};

const OUTCOME_TEXT: Record<ReportOutcome, string> = {
  warned: "The member was warned",
  suspended: "The member was suspended",
  banned: "The member was banned",
  removed: "The content was removed",
  dismissed: "The report was dismissed",
};

function WhatWasReported({ r, now }: { r: Report; now: number }) {
  const where = r.kind === "message" ? `Direct message to ${r.reporters[0]?.person.name ?? "a member"}` : r.kind === "profile" ? `@${r.author.handle ?? ""}` : r.place;
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex items-center gap-3">
        <Avatar name={r.author.name} src={r.author.avatarUrl} className="size-10" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{r.author.name}</p>
          <p className="text-xs text-ink-subtle">
            {where} · {r.kind === "profile" ? "Profile bio" : timeAgo(r.raisedAt, now)}
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-ink">{r.body}</p>
      {r.outcome === "removed" && <p className="mt-3 text-xs font-medium text-danger">Removed. Members no longer see this.</p>}
      {r.kind === "post" && (
        <p className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-ink-subtle">
          <MessageCircle className="size-3.5" aria-hidden /> {r.replies} replies
        </p>
      )}
    </div>
  );
}

export function ReportCaseScreen({ id }: { id: string }) {
  const { data: r, isPending, isError } = useReport(id);
  const update = useUpdateReport();
  const actions = useReportActions();
  const toast = useToastStore((s) => s.push);

  if (isError)
    return (
      <div className="space-y-4">
        <BackLink href="/community/moderation" label="Back to Reports" />
        <Card className="p-10 text-center text-sm text-ink-muted">This case doesn’t exist or was removed.</Card>
      </div>
    );
  if (isPending || !r)
    return (
      <div className="space-y-6">
        <BackLink href="/community/moderation" label="Back to Reports" />
        <Skeleton className="h-32 w-full rounded-card" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );

  const now = r.now;
  const done = r.status === "resolved";
  const warnings = r.prior.filter((p) => p.kind === "warned").length;
  const suspensions = r.prior.filter((p) => p.kind === "suspended").length;
  const patch = (p: { priority?: Priority; assigneeId?: string | null }) =>
    update.mutate({ id: r.id, ...p }, { onError: () => toast({ tone: "error", title: "Couldn’t update the case", description: "Please try again." }) });
  const go = (a: ReportOutcome) => actions.start(a, r);
  const first = firstName(r.author.name);
  const assignee = MODERATORS.find((m) => m.id === r.assigneeId);

  return (
    <div className="space-y-6">
      <BackLink href="/community/moderation" label="Back to Reports" />

      <Card className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
            {r.id}
            <span className="scale-90">
              <KindPill kind={r.kind} />
            </span>
            <PriorityBadge priority={r.priority} />
            <ReportStatusBadge status={r.status} />
          </div>
          <h1 className="mt-2 font-heading text-2xl font-medium">{r.title}</h1>
          <p className="mt-1 text-xs text-ink-muted">
            Reported {r.reporters.length} {r.reporters.length === 1 ? "time" : "times"}, first {timeAgo(r.raisedAt, now).toLowerCase()} · Posted by {r.author.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OptionPicker
            label="Priority"
            value={r.priority}
            onChange={(priority) => patch({ priority })}
            trigger={`Priority: ${PRIORITY_LABEL[r.priority]}`}
            className="h-10 w-auto"
            menuClassName="w-[200px]"
            options={(["high", "normal", "low"] as const).map((p) => ({
              value: p,
              label: PRIORITY_LABEL[p],
              icon: <span aria-hidden className={cn("size-2.5 rounded-full", PRIORITY_DOT[p])} />,
            }))}
          />
          <OptionPicker
            label="Assigned to"
            value={r.assigneeId ?? ""}
            onChange={(v) => patch({ assigneeId: v || null })}
            trigger={
              <span className="flex items-center gap-2">
                {assignee ? (
                  <Avatar name={assignee.name} src={assignee.avatarUrl} className="size-6" />
                ) : (
                  <span className="flex size-6 items-center justify-center rounded-full bg-surface-page text-ink-subtle">
                    <User className="size-3.5" aria-hidden />
                  </span>
                )}
                {assignee?.short ?? "Unassigned"}
              </span>
            }
            className="h-10 w-auto"
            menuClassName="w-[260px]"
            align="end"
            options={[
              { value: "", label: "Unassigned" },
              // Only super admins can hand a case to someone else.
              ...MODERATORS.filter((m) => CURRENT_ADMIN.superAdmin || m.id === ME_ID || m.id === r.assigneeId).map((m, i) => ({
                value: m.id,
                label: m.id === ME_ID ? `${m.name} (you)` : m.name,
                description: m.role,
                divider: i === 0,
                icon: <Avatar name={m.name} src={m.avatarUrl} className="size-7" />,
              })),
            ]}
          />
          <Button variant="outline" disabled={done} onClick={() => go("dismissed")}>
            Dismiss report
          </Button>
          <Button variant="dark" disabled={done} onClick={() => go("removed")}>
            Remove content
          </Button>
        </div>
      </Card>

      {done && r.outcome && (
        <div className="flex items-center gap-3 rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          <span>
            Resolved. {OUTCOME_TEXT[r.outcome]}. The details are in the{" "}
            <Link href="/community/moderation/log" className="font-medium underline">
              action log
            </Link>
            .
          </span>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Section title="What was reported" aside="Shown as members see it">
            <WhatWasReported r={r} now={now} />
          </Section>

          <Section title="Who reported it" aside={`${r.reporters.length} ${r.reporters.length === 1 ? "member" : "members"}`}>
            <ul className="space-y-5">
              {r.reporters.map((rep, i) => (
                <li key={i} className="flex gap-3">
                  <Avatar name={rep.person.name} src={rep.person.avatarUrl} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                      {rep.person.name}
                      <Badge tone="neutral" className="border-0 bg-surface-page font-normal">
                        {REASON_LABEL[rep.reason]}
                      </Badge>
                    </p>
                    <p className="mt-0.5 text-sm text-ink-muted">{rep.note || "—"}</p>
                  </div>
                  <span className="shrink-0 text-xs text-ink-subtle">{timeAgo(rep.at, now)}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="This member before today" aside={`${r.prior.length} earlier ${r.prior.length === 1 ? "case" : "cases"}`}>
            {r.prior.length === 0 ? (
              <p className="text-sm text-ink-subtle">No earlier cases. This is the first time {first} has been reported.</p>
            ) : (
              <ul className="divide-y divide-line">
                {r.prior.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <Badge tone={PRIOR[p.kind].tone} className="w-[120px] justify-center">
                      {PRIOR[p.kind].label}
                    </Badge>
                    <span className="flex-1 text-sm text-ink-muted">{p.text}</span>
                    <span className="text-xs text-ink-subtle">{dateLong(p.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar name={r.author.name} src={r.author.avatarUrl} className="size-14" />
              <div>
                <p className="text-lg font-medium">{r.author.name}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-ink-subtle">
                  {r.author.plan && <PlanBadge plan={r.author.plan} />}
                  {r.author.since && `Since ${new Date(r.author.since).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "Africa/Lagos" })}`}
                </p>
              </div>
            </div>
            <p className={cn("mt-4 flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium", warnings || suspensions ? "bg-warning-soft text-[#9a6b12]" : "bg-surface-page text-ink-muted")}>
              <Flag className="size-3.5" aria-hidden />
              {warnings ? `${warnings} ${warnings === 1 ? "warning" : "warnings"}` : "No warnings"}, {suspensions ? `${suspensions} ${suspensions === 1 ? "suspension" : "suspensions"}` : "no suspensions"}
            </p>
            {r.author.memberId ? (
              <Link href={`/members/${r.author.memberId}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-500 hover:underline">
                View full profile <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : (
              <p className="mt-4 text-xs text-ink-subtle">Not linked to a member record.</p>
            )}
          </Card>

          <Section title="Take action">
            <div className="-mx-2 -my-1">
              <ActionRow action="warn" title="Warn the member" description="A written warning, logged against the account" disabled={done} onClick={() => go("warned")} />
              <ActionRow action="suspend" title="Suspend the member" description="Cannot post or reply for a set period" disabled={done} onClick={() => go("suspended")} />
              <ActionRow action="ban" title="Ban the member" description="Permanent. Membership ends and billing stops" danger disabled={done} onClick={() => go("banned")} />
              <ActionRow action="remove" title="Remove the content" description="Takes the post down and tells the author why" danger disabled={done} onClick={() => go("removed")} />
              <ActionRow action="dismiss" title="Dismiss the report" description="Nothing was wrong. Tells the reporters it was looked at" disabled={done} onClick={() => go("dismissed")} />
            </div>
          </Section>

          <Section title="Case history">
            <Timeline items={r.history} now={now} />
          </Section>
        </div>
      </div>
      {actions.dialogs}
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-brand-500">
      <ArrowLeft className="size-4" aria-hidden /> {label}
    </Link>
  );
}
