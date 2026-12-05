"use client";

import { CalendarDays, ChevronRight, Layers, Link2, MoreHorizontal, Pencil, Plus, Power, Share2, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/features/reminders/hooks/use-starting-soon";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useCircleRules, useEndSession, useInnerCircleUi, useMeetings } from "../hooks/use-inner-circle";
import type { Meeting } from "../types";
import { MeetingPost, meetingWhen } from "./meeting-card";

const stripHtml = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const DAY = 86_400_000;

export function MeetingsScreen() {
  const now = useNow(30_000);
  const toast = useToastStore((s) => s.push);
  const [tab, setTab] = useState<"live" | "upcoming">("live");
  const { data, isPending } = useMeetings(tab);
  const { data: rules } = useCircleRules();
  const openMeeting = useInnerCircleUi((s) => s.setMeetingOpen);
  const end = useEndSession();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [ending, setEnding] = useState<Meeting | null>(null);
  const selected = data?.find((m) => m.id === pickedId) ?? data?.[0];
  const held = rules?.defaulters.filter((d) => d.kind === "held" && now - new Date(d.at).getTime() < DAY).length ?? 0;

  const share = (m: Meeting) => {
    const url = `${window.location.origin}/community/inner-circle/meetings?session=${m.id}`;
    void navigator.clipboard.writeText(url).then(
      () => toast({ tone: "success", icon: Link2, title: "Link copied", description: "Only Inner Circle members can open it." }),
      () => toast({ tone: "error", title: "Couldn’t copy the link", description: url })
    );
  };

  const menu = (m: Meeting) => (
    <DropdownMenu
      label={`Actions for ${m.title}`}
      width={200}
      triggerClassName="rounded-md p-1 text-ink hover:bg-black/5"
      trigger={<MoreHorizontal className="size-4" aria-hidden />}
      items={[
        { id: "edit", label: "Edit meeting", icon: <Pencil className="size-4" aria-hidden />, onSelect: () => openMeeting(true, m.id) },
        { id: "share", label: "Copy link", icon: <Link2 className="size-4" aria-hidden />, onSelect: () => share(m) },
        { id: "end", label: m.status === "live" ? "End session" : "Cancel session", tone: "danger", divider: true, icon: <Power className="size-4" aria-hidden />, onSelect: () => setEnding(m) },
      ]}
    />
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Session status" className="inline-flex rounded-lg border border-line bg-white p-1">
            {(["live", "upcoming"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tab === t}
                onClick={() => {
                  setTab(t);
                  setPickedId(null);
                }}
                className={cn("h-8 rounded-md px-5 text-[13px] capitalize transition-colors", tab === t ? "bg-brand-500 font-medium text-white" : "text-ink-muted hover:text-ink")}
              >
                {t}
              </button>
            ))}
          </div>
          <Button variant="dark" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => openMeeting(true)}>
            Create meeting
          </Button>
        </div>

        {isPending ? (
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)
        ) : data?.length === 0 ? (
          <Card className="p-10 text-center text-sm text-ink-muted">
            {tab === "live" ? "No sessions are live right now." : "No upcoming sessions."}{" "}
            <button type="button" onClick={() => openMeeting(true)} className="font-medium text-brand-500 hover:underline">
              Create one
            </button>
          </Card>
        ) : (
          <div className="space-y-4">
            {data?.map((m) => (
              <MeetingPost
                key={m.id}
                meeting={m}
                now={now}
                selected={selected?.id === m.id}
                onSelect={() => setPickedId(m.id)}
                menu={menu(m)}
                onShare={() => share(m)}
                onJoin={() => toast({ tone: "info", title: `Joining ${m.title}`, description: "The room opens once the streaming service is connected." })}
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4 lg:sticky lg:top-4">
        <Link href="/community/inner-circle/rules" className="flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-3.5 hover:border-brand-200">
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-brand-500">
            <Layers className="size-4" aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-medium text-ink">Moderation Queue</span>
            <span className="block text-xs text-ink-muted">
              {held} pending {held === 1 ? "post" : "posts"}
            </span>
          </span>
          <ChevronRight className="size-5 text-ink" aria-hidden />
        </Link>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-medium text-ink">About this Meeting</h2>
            {selected && (
              <Button size="sm" className="rounded-full" leftIcon={<Pencil className="size-3.5" aria-hidden />} onClick={() => openMeeting(true, selected.id)}>
                Edit Meeting
              </Button>
            )}
          </div>
          {selected ? (
            <>
              <h3 className="mt-4 text-sm font-medium text-ink">Description</h3>
              <p className="mt-1.5 text-sm leading-6 text-ink-muted">{stripHtml(selected.description) || "No description yet."}</p>
              <dl className="mt-4 space-y-3 text-sm">
                {(
                  [
                    [UserRound, "Host", selected.hostName],
                    [CalendarDays, "Date & Time", meetingWhen(selected.startsAt, true)],
                    [Users, "Attendees", `${selected.status === "live" ? (selected.listening ?? 0) : selected.interested} ${selected.status === "live" ? "listening now" : "members"}`],
                  ] as const
                ).map(([Icon, k, v]) => (
                  <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
                    <dt className="flex items-center gap-2 text-ink">
                      <Icon className="size-4" aria-hidden /> {k}
                    </dt>
                    <dd className="text-ink-muted">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap gap-2 border-b border-line pb-5">
                <Button variant="outline" size="sm" className="rounded-full" leftIcon={<Share2 className="size-3.5" aria-hidden />} onClick={() => share(selected)}>
                  Share Link
                </Button>
                <Button variant="danger" size="sm" className="rounded-full" leftIcon={<Power className="size-3.5" aria-hidden />} onClick={() => setEnding(selected)}>
                  {selected.status === "live" ? "End Session" : "Cancel Session"}
                </Button>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-ink-muted">Pick a session to see its details.</p>
          )}
          {rules?.settings.guidelinesOn && (
            <>
              <h3 className="mt-5 text-sm font-medium text-ink">Inner Circle Guidelines</h3>
              <ol className="mt-3 space-y-2.5">
                {rules.settings.guidelines.map((g, i) => (
                  <li key={g.id} className="flex gap-2.5 text-xs leading-5 text-ink-muted">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[10px] font-medium text-brand-500">{i + 1}</span>
                    {g.text}
                  </li>
                ))}
              </ol>
            </>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={ending !== null}
        title={ending?.status === "live" ? `End ${ending.title}?` : `Cancel ${ending?.title ?? "this session"}?`}
        description={
          ending?.status === "live"
            ? `Everyone in the room (${ending.listening ?? 0} listening) is disconnected and the session moves to past sessions.`
            : "It is taken off the schedule and members who set a reminder are told it is cancelled."
        }
        confirmLabel={ending?.status === "live" ? "End session" : "Cancel session"}
        cancelLabel="Keep it"
        loading={end.isPending}
        onCancel={() => setEnding(null)}
        onConfirm={() =>
          ending &&
          end.mutate(ending.id, {
            onSuccess: () => {
              toast({ tone: "success", title: ending.status === "live" ? "Session ended" : "Session cancelled", description: ending.title });
              setEnding(null);
              setPickedId(null);
            },
            onError: () => toast({ tone: "error", title: "Couldn’t do that", description: "Please try again." }),
          })
        }
      />
    </div>
  );
}
