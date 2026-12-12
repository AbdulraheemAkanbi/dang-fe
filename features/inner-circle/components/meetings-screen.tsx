"use client";

import { CalendarDays, ChevronRight, Download, Layers, Link2, MoreHorizontal, Pencil, Plus, Power, Send, Share2, Trash2, UserRound, Users, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldLabel } from "@/components/ui/decision-dialog";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useNow } from "@/features/reminders/hooks/use-starting-soon";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import {
  useCancelSession,
  useChatFlags,
  useCircleRules,
  useDeleteMeeting,
  useEndSession,
  useInnerCircleUi,
  useJoinMeeting,
  useMeetingRecording,
  useMeetings,
  usePublishMeeting,
} from "../hooks/use-inner-circle";
import type { Meeting, MeetingTab } from "../types";
import { MeetingPost, meetingWhen } from "./meeting-card";

const stripHtml = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const TABS: { id: MeetingTab; label: string; empty: string }[] = [
  { id: "live", label: "Live", empty: "No sessions are live right now." },
  { id: "upcoming", label: "Upcoming", empty: "No upcoming sessions." },
  { id: "past", label: "Past", empty: "No past sessions yet." },
  { id: "drafts", label: "Drafts", empty: "No drafts." },
  { id: "cancelled", label: "Cancelled", empty: "Nothing cancelled." },
];

const icon = (I: typeof Pencil) => <I className="size-4" aria-hidden />;

export function MeetingsScreen() {
  const now = useNow(30_000);
  const toast = useToastStore((s) => s.push);
  const [tab, setTab] = useState<MeetingTab>("live");
  const { data, isPending, error } = useMeetings(tab);
  const { data: rules } = useCircleRules();
  const { data: flags } = useChatFlags({ reviewed: false });
  const openMeeting = useInnerCircleUi((s) => s.setMeetingOpen);
  const end = useEndSession();
  const cancel = useCancelSession();
  const publish = usePublishMeeting();
  const del = useDeleteMeeting();
  const join = useJoinMeeting();
  const recording = useMeetingRecording();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [ending, setEnding] = useState<Meeting | null>(null);
  const [cancelling, setCancelling] = useState<{ m: Meeting; reason: string; notify: boolean } | null>(null);
  const [publishing, setPublishing] = useState<{ m: Meeting; notify: boolean } | null>(null);
  const [deleting, setDeleting] = useState<Meeting | null>(null);
  const list = data?.items ?? [];
  const selected = list.find((m) => m.id === pickedId) ?? list[0];
  const waiting = flags?.total ?? 0;
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e) });

  const share = (m: Meeting) => {
    const url = m.shareUrl ?? `${window.location.origin}/community/inner-circle/meetings?session=${m.id}`;
    void navigator.clipboard.writeText(url).then(
      () => toast({ tone: "success", icon: Link2, title: "Link copied", description: "Only Inner Circle members can open it." }),
      () => toast({ tone: "error", title: "Couldn’t copy the link", description: url })
    );
  };

  const joinLive = (m: Meeting) =>
    join.mutate(m.id, {
      onSuccess: (t) => {
        if (!t.url) return toast({ tone: "error", title: "The room isn’t ready", description: "The server didn’t send a room link. Try again in a moment." });
        const url = new URL(t.url);
        if (t.token) url.searchParams.set("t", t.token);
        window.open(url.toString(), "_blank", "noopener");
      },
      onError: fail("Couldn’t join the session"),
    });

  const openRecording = (m: Meeting) =>
    recording.mutate(m.id, {
      onSuccess: (url) => (url ? window.open(url, "_blank", "noopener") : toast({ tone: "info", title: "No recording yet", description: "It appears here once it has been processed." })),
      onError: (e) => toast({ tone: "info", title: "No recording yet", description: errorMessage(e) }),
    });

  const menuItems = (m: Meeting): DropdownMenuItem[] => {
    const edit = { id: "edit", label: "Edit meeting", icon: icon(Pencil), onSelect: () => openMeeting(true, m.id) };
    const copy = { id: "share", label: "Copy link", icon: icon(Link2), onSelect: () => share(m) };
    switch (m.status) {
      case "live":
        return [edit, copy, { id: "end", label: "End session", tone: "danger", divider: true, icon: icon(Power), onSelect: () => setEnding(m) }];
      case "upcoming":
        return [edit, copy, { id: "cancel", label: "Cancel session", tone: "danger", divider: true, icon: icon(XCircle), onSelect: () => setCancelling({ m, reason: "", notify: true }) }];
      case "draft":
        return [
          edit,
          { id: "publish", label: "Publish", icon: icon(Send), onSelect: () => setPublishing({ m, notify: true }) },
          { id: "delete", label: "Delete draft", tone: "danger", divider: true, icon: icon(Trash2), onSelect: () => setDeleting(m) },
        ];
      case "past":
        return [copy, ...(m.record ? [{ id: "rec", label: "Download recording", icon: icon(Download), onSelect: () => openRecording(m) }] : [])];
      default:
        return [];
    }
  };

  const menu = (m: Meeting) => {
    const items = menuItems(m);
    return items.length ? (
      <DropdownMenu label={`Actions for ${m.title}`} width={210} triggerClassName="rounded-md p-1 text-ink hover:bg-black/5" trigger={<MoreHorizontal className="size-4" aria-hidden />} items={items} />
    ) : null;
  };

  const cardAction = (m: Meeting) =>
    m.status === "draft" ? (
      <Button size="sm" className="rounded-full px-4" onClick={() => setPublishing({ m, notify: true })}>
        Publish
      </Button>
    ) : m.status === "past" && m.record ? (
      <Button size="sm" variant="outline" className="rounded-full px-4" loading={recording.isPending && recording.variables === m.id} leftIcon={<Download className="size-3.5" aria-hidden />} onClick={() => openRecording(m)}>
        Recording
      </Button>
    ) : undefined;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Session status" className="inline-flex flex-wrap rounded-lg border border-line bg-white p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setPickedId(null);
                }}
                className={cn("h-8 rounded-md px-4 text-[13px] transition-colors", tab === t.id ? "bg-brand-500 font-medium text-white" : "text-ink-muted hover:text-ink")}
              >
                {t.label}
                {data && data.counts[t.id] > 0 && <span className={cn("ml-1.5 text-xs", tab === t.id ? "text-white/80" : "text-ink-subtle")}>{data.counts[t.id]}</span>}
              </button>
            ))}
          </div>
          <Button variant="dark" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => openMeeting(true)}>
            Create meeting
          </Button>
        </div>

        {isPending ? (
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)
        ) : error ? (
          <Card className="p-10 text-center text-sm text-danger">Couldn’t load sessions: {errorMessage(error)}</Card>
        ) : list.length === 0 ? (
          <Card className="p-10 text-center text-sm text-ink-muted">
            {TABS.find((t) => t.id === tab)?.empty}{" "}
            {(tab === "live" || tab === "upcoming" || tab === "drafts") && (
              <button type="button" onClick={() => openMeeting(true)} className="font-medium text-brand-500 hover:underline">
                Create one
              </button>
            )}
          </Card>
        ) : (
          <div className="space-y-4">
            {list.map((m) => (
              <MeetingPost
                key={m.id}
                meeting={m}
                now={now}
                selected={selected?.id === m.id}
                onSelect={() => setPickedId(m.id)}
                menu={menu(m)}
                onShare={() => share(m)}
                onJoin={() => joinLive(m)}
                joining={join.isPending && join.variables === m.id}
                action={cardAction(m)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4 lg:sticky lg:top-4">
        <Link href="/community/inner-circle/rules#flagged" className="flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-3.5 hover:border-brand-200">
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-brand-500">
            <Layers className="size-4" aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-medium text-ink">Moderation Queue</span>
            <span className="block text-xs text-ink-muted">
              {waiting} {waiting === 1 ? "message" : "messages"} to review
            </span>
          </span>
          <ChevronRight className="size-5 text-ink" aria-hidden />
        </Link>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-medium text-ink">About this Meeting</h2>
            {selected && selected.status !== "past" && selected.status !== "cancelled" && (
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
                    [Users, "Attendees", selected.status === "live" ? `${selected.listening ?? 0} listening now` : `${selected.interested} interested`],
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
                {selected.status !== "draft" && selected.status !== "cancelled" && (
                  <Button variant="outline" size="sm" className="rounded-full" leftIcon={<Share2 className="size-3.5" aria-hidden />} onClick={() => share(selected)}>
                    Share Link
                  </Button>
                )}
                {selected.status === "live" && (
                  <Button variant="danger" size="sm" className="rounded-full" leftIcon={<Power className="size-3.5" aria-hidden />} onClick={() => setEnding(selected)}>
                    End Session
                  </Button>
                )}
                {selected.status === "upcoming" && (
                  <Button variant="danger" size="sm" className="rounded-full" leftIcon={<XCircle className="size-3.5" aria-hidden />} onClick={() => setCancelling({ m: selected, reason: "", notify: true })}>
                    Cancel Session
                  </Button>
                )}
                {selected.status === "draft" && (
                  <Button size="sm" className="rounded-full" leftIcon={<Send className="size-3.5" aria-hidden />} onClick={() => setPublishing({ m: selected, notify: true })}>
                    Publish
                  </Button>
                )}
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-ink-muted">Pick a session to see its details.</p>
          )}
          {rules?.settings.guidelinesOn && rules.settings.guidelines.length > 0 && (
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
        title={`End ${ending?.title ?? "this session"}?`}
        description={`Everyone in the room (${ending?.listening ?? 0} listening) is disconnected and the session moves to past sessions.`}
        confirmLabel="End session"
        cancelLabel="Keep it"
        loading={end.isPending}
        onCancel={() => setEnding(null)}
        onConfirm={() =>
          ending &&
          end.mutate(ending.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Session ended", description: ending.title });
              setEnding(null);
              setPickedId(null);
            },
            onError: fail("Couldn’t end the session"),
          })
        }
      />

      <ConfirmDialog
        open={cancelling !== null}
        title={`Cancel ${cancelling?.m.title ?? "this session"}?`}
        description="It is taken off the schedule and members are told why."
        confirmLabel="Cancel session"
        cancelLabel="Keep it"
        loading={cancel.isPending}
        confirmDisabled={(cancelling?.reason.trim().length ?? 0) < 3}
        onCancel={() => setCancelling(null)}
        onConfirm={() =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.m.id, reason: cancelling.reason, notifyMembers: cancelling.notify },
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Session cancelled", description: cancelling.m.title });
                setCancelling(null);
                setPickedId(null);
              },
              onError: fail("Couldn’t cancel the session"),
            }
          )
        }
      >
        {cancelling && (
          <div className="space-y-3 text-left">
            <div>
              <FieldLabel htmlFor="ic-cancel-reason">Reason (members see it)</FieldLabel>
              <textarea
                id="ic-cancel-reason"
                rows={2}
                maxLength={500}
                value={cancelling.reason}
                onChange={(e) => setCancelling({ ...cancelling, reason: e.target.value })}
                placeholder="e.g. The host is unwell. We’ll reschedule soon."
                className="block w-full resize-none rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>
            <label className="flex items-center justify-between gap-3 text-sm text-ink">
              <span>Tell every circle member (off: only those who set a reminder)</span>
              <Switch checked={cancelling.notify} onChange={(e) => setCancelling({ ...cancelling, notify: e.target.checked })} />
            </label>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={publishing !== null}
        tone="primary"
        title={`Publish ${publishing?.m.title ?? "this session"}?`}
        description="Inner Circle members can see it and tap “Remind me”."
        confirmLabel="Publish"
        loading={publish.isPending}
        onCancel={() => setPublishing(null)}
        onConfirm={() =>
          publishing &&
          publish.mutate(
            { id: publishing.m.id, notifyMembers: publishing.notify },
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Session published", description: publishing.m.title });
                setPublishing(null);
              },
              onError: fail("Couldn’t publish it"),
            }
          )
        }
      >
        {publishing && (
          <label className="flex items-center justify-between gap-3 text-sm text-ink">
            <span>Notify every circle member</span>
            <Switch checked={publishing.notify} onChange={(e) => setPublishing({ ...publishing, notify: e.target.checked })} />
          </label>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete the draft “${deleting?.title ?? ""}”?`}
        description="It was never published, so no member has seen it. This can’t be undone."
        confirmLabel="Delete draft"
        loading={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast({ tone: "success", icon: Trash2, title: "Draft deleted" });
              setDeleting(null);
              setPickedId(null);
            },
            onError: fail("Couldn’t delete the draft"),
          })
        }
      />
    </div>
  );
}
