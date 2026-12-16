"use client";

import { Eye, HeartHandshake, Lock, LockOpen, TriangleAlert, User } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { useToastStore } from "@/stores/toast-store";
import { useAssignSignal, useModerators, useSignal } from "../hooks/use-moderation";
import { useCrisisActions } from "./crisis-dialogs";
import { BackLink, Section, Timeline } from "./report-case";
import { ActionRow, AnonymousPill, clock, CrisisStatusBadge, timeAgo } from "./shared";
import { ref } from "../data/labels";

const BACK = { href: "/community/moderation/crisis", label: "Back to Crisis signals" };

function minutesBetween(a: string, b: string) {
  const m = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000);
  return m <= 1 ? "a minute" : m < 60 ? `${m} minutes` : `${Math.round(m / 60)} hours`;
}

export function CrisisCaseScreen({ id }: { id: string }) {
  const { data: s, isPending, isError } = useSignal(id);
  const assign = useAssignSignal();
  const actions = useCrisisActions();
  const toast = useToastStore((t) => t.push);
  const mods = useModerators();

  if (isError)
    return (
      <div className="space-y-4">
        <BackLink {...BACK} />
        <Card className="p-10 text-center text-sm text-ink-muted">This signal doesn’t exist.</Card>
      </div>
    );
  if (isPending || !s)
    return (
      <div className="space-y-6">
        <BackLink {...BACK} />
        <Skeleton className="h-20 w-full rounded-card" />
        <Skeleton className="h-32 w-full rounded-card" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );

  const now = s.now;
  const assignee = mods.find(s.assigneeId);
  const closed = s.status === "closed";

  return (
    <div className="space-y-6">
      <BackLink {...BACK} />

      <div className="flex gap-3 rounded-xl border border-[#f3d9a8] bg-warning-soft p-4 text-[#9a6b12]">
        <HeartHandshake className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="text-sm">
          <p className="font-medium">Flagged for language about {s.signal.replace(/^Expressions of /i, "").replace(/^Mentions of /i, "").toLowerCase()}</p>
          <p className="mt-0.5 text-xs leading-5">
            The member has not been told and will not be. Nothing on this page is visible to them. The system flags phrases, not intent, and it is often wrong.
          </p>
        </div>
      </div>

      <Card className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
            {ref(s)}
            {s.anonymous && <AnonymousPill />}
            <CrisisStatusBadge status={s.status} />
          </div>
          <h1 className="mt-2 font-heading text-2xl font-medium">{s.signal}</h1>
          <p className="mt-1 text-xs text-ink-muted">
            Flagged {timeAgo(s.flaggedAt, now).toLowerCase()} · {s.source} in {s.space}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OptionPicker
            label="Assigned to"
            value={s.assigneeId ?? ""}
            onChange={(v) =>
              assign.mutate({ id: s.id, assigneeId: v || null }, { onError: () => toast({ tone: "error", title: "Couldn’t assign", description: "Please try again." }) })
            }
            trigger={
              <span className="flex items-center gap-2">
                {assignee ? (
                  <Avatar name={assignee.name} src={assignee.avatarUrl} className="size-6" />
                ) : (
                  <span className="flex size-6 items-center justify-center rounded-full bg-surface-page text-ink-subtle">
                    <User className="size-3.5" aria-hidden />
                  </span>
                )}
                {assignee?.short ?? "Nobody yet"}
              </span>
            }
            className="h-10 w-auto"
            menuClassName="w-[260px]"
            align="end"
            options={[
              { value: "", label: "Nobody yet" },
              ...mods.list.map((m, i) => ({
                value: m.id,
                label: m.id === mods.meId ? `${m.name} (you)` : m.name,
                description: m.role,
                divider: i === 0,
                icon: <Avatar name={m.name} src={m.avatarUrl} className="size-7" />,
              })),
            ]}
          />
          <Button variant="outline" disabled={s.status !== "needs_human" || actions.pending} onClick={() => actions.markCheckedIn(s)}>
            Mark as checked in
          </Button>
          <Button variant="dark" disabled={closed} onClick={() => actions.start("checkin", s, now)}>
            Send a check-in
          </Button>
        </div>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Section title="The post" aside={s.anonymous ? "Identity is not stored with it" : undefined}>
            <div className="rounded-xl border border-line p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                  <Lock className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    {s.displayName} {s.anonymous && <AnonymousPill />}
                  </p>
                  <p className="text-xs text-ink-subtle">
                    {s.space} · {clock(s.postedAt, now)}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-6 text-ink">{s.text}</p>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs">
                <span className="flex items-center gap-1.5 text-success">
                  <Eye className="size-3.5" aria-hidden /> Live and unlabelled, exactly as she posted it
                </span>
                <span className="text-ink-subtle">
                  {s.replies} replies · {s.hearts} hearts
                </span>
              </div>
            </div>
          </Section>

          <Section title="Why it was flagged">
            <dl className="divide-y divide-line text-sm">
              {[
                ["Signal", s.signal],
                ["Matched on", s.matchedOn],
                ["Confidence", s.confidence],
                ["Flagged at", `${clock(s.flaggedAt, now)}, ${minutesBetween(s.postedAt, s.flaggedAt)} after posting`],
                ["Seen by", mods.find(s.lookedAtById)?.name ?? "Nobody yet"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 py-3 first:pt-0">
                  <dt className="text-ink-subtle">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 flex gap-2 rounded-lg bg-surface-page p-3 text-xs leading-5 text-ink-muted">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              This is pattern matching on words. It is not a diagnosis and it is not a judgement about anybody. Read the post yourself before you decide anything.
            </p>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Start here">
            <div className="-mx-2 -my-1">
              <ActionRow action="checkin" title="Send a check-in message" description="A private message from the DANG team. She stays anonymous" disabled={closed} onClick={() => actions.start("checkin", s, now)} />
              <ActionRow action="resources" title="Share support resources" description="Sends the resource list set in Settings" disabled={closed} onClick={() => actions.start("resources", s, now)} />
              <ActionRow action="checked_in" title="Mark as checked in" description="Records that a person has read this and acted" disabled={s.status !== "needs_human"} onClick={() => actions.markCheckedIn(s)} />
              <ActionRow action="escalate" title="Escalate to Ifedayo" description="For anything you should not decide alone" onClick={() => actions.start("escalate", s, now)} />
            </div>
          </Section>

          <Card className="border-danger/40 p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-danger">
              <LockOpen className="size-4" aria-hidden /> Emergency unmask
            </p>
            {s.unmasked ? (
              <p className="mt-3 text-sm leading-6 text-ink-muted">
                Unmasked and written to the action log. The identity was sent to you and Ifedayo privately and is kept out of this panel on purpose.
              </p>
            ) : (
              <>
                <p className="mt-3 text-xs leading-5 text-ink-muted">
                  Anonymous posts are stored with the identity separated from the post. Unmasking is a deliberate lookup, it is permanent, and it is written into the action log with your name on it.
                </p>
                <p className="mt-3 text-xs font-medium leading-5 text-ink">Only for a credible risk to someone’s life. Everything else gets a check-in.</p>
                <Button variant="outline-danger" className="mt-4 w-full" leftIcon={<LockOpen className="size-4" aria-hidden />} onClick={() => actions.start("unmask", s, now)}>
                  Unmask this member
                </Button>
              </>
            )}
          </Card>

          <Section title="History">
            <Timeline items={s.history} now={now} />
          </Section>
        </div>
      </div>
      {actions.dialogs}
    </div>
  );
}
