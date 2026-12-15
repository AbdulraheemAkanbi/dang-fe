"use client";

import { ArrowLeft, ArrowRight, BookmarkPlus, CircleCheck, Download, FileText, MessageSquareText, Paperclip, Smile, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { cn } from "@/lib/cn";
import { createId } from "@/lib/id";
import { formatMoney } from "@/lib/format";
import { errorMessage } from "@/services/core/api-error";
import { supportService } from "@/services/support.service";
import { useToastStore } from "@/stores/toast-store";
import { useAddSavedReply, useAssignToMe, useDeleteSavedReply, useReply, useResolveTicket, useSavedReplies, useSupportAgents, useTicket, useUpdateTicket } from "../hooks/use-communications";
import type { Attachment, SupportAgent, Ticket, TicketMessage, TicketOutcome, TicketPriority } from "../types";
import { PRIORITY_DOT, PRIORITY_LABEL, TicketStatusBadge, messageTime, updatedAgo } from "./shared";
import { planName } from "./support-screen";

const EMOJI = ["🙂", "🙏", "💜", "👍", "🎉", "😊"];
const TZ = "Africa/Lagos";
const FILE_MAX = 10 * 1024 * 1024;
const dateLong = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
const dateShort = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const minutesLabel = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} minutes`);

function Section({ title, aside, children, className }: { title: string; aside?: string; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {aside && <span className="text-xs text-ink-subtle">{aside}</span>}
      </div>
      {children}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-3 text-sm last:border-0">
      <span className="text-ink-subtle">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}

function Message({ m, t, now, agents, onOpen }: { m: TicketMessage; t: Ticket; now: number; agents: SupportAgent[]; onOpen: (a: Attachment) => void }) {
  const staff = m.from === "admin" ? agents.find((a) => a.id === m.authorId) : undefined;
  const name = m.from === "admin" ? (m.authorName ?? staff?.name ?? "Support") : t.member.name;
  const avatar = m.from === "admin" ? (m.authorAvatar ?? staff?.avatarUrl) : t.member.avatarUrl;
  const sub = m.from === "admin" ? (m.internal ? "Internal" : m.authorId && m.authorId === t.assigneeId ? "Assigned" : "Support") : [planName(t.member.planLabel), t.member.location?.replace(", Nigeria", ", NG")].filter(Boolean).join(" · ");
  return (
    <li className="px-5 py-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={avatar} className="size-8" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            {name}
            {m.internal && <Badge tone="warning">Internal note</Badge>}
          </p>
          <p className="text-xs text-ink-subtle">{sub}</p>
        </div>
        <span className="text-xs text-ink-subtle">{messageTime(m.at, now)}</span>
      </div>
      <div className={cn("mt-3 rounded-xl border px-4 py-3 text-sm leading-6", m.internal ? "border-[#f3d9a8] bg-warning-soft" : m.from === "admin" ? "border-brand-100 bg-brand-50/50" : "border-line")}>
        <p className="whitespace-pre-wrap">{m.body}</p>
        {m.attachments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {m.attachments.map((a) => (
              <button key={a.id} type="button" onClick={() => onOpen(a)} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs text-ink hover:bg-surface-page">
                <Paperclip className="size-3.5" aria-hidden /> {a.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/** Server attachments are fetched as a 15-minute link when opened. */
function Lightbox({ open, sender, now, onClose }: { open: { a: Attachment; m: TicketMessage; url?: string; error?: string } | null; sender: string; now: number; onClose: () => void }) {
  const a = open?.a;
  const url = open?.url;
  const isImage = a && (a.contentType?.startsWith("image/") || /\.(png|jpe?g|gif|webp|heic)$/i.test(a.name));
  return (
    <Dialog open={open !== null} onClose={onClose} label={a?.name ?? "Attachment"} placement="center" className="h-[min(720px,90dvh)] w-[min(1000px,calc(100vw-2rem))] max-w-none bg-[#0f0f14] text-white backdrop:bg-black/80">
      {a && open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.name}</p>
              <p className="text-xs text-white/60">
                Sent by {sender} · {messageTime(open.m.at, now)} · {a.sizeKb} KB
              </p>
            </div>
            {url ? (
              <a href={url} download={a.name} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm hover:bg-white/20">
                <Download className="size-4" aria-hidden /> Download
              </a>
            ) : (
              <span className="inline-flex h-9 cursor-wait items-center gap-1.5 rounded-lg bg-white/5 px-3 text-sm text-white/50">
                <Download className="size-4" aria-hidden /> Download
              </span>
            )}
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 hover:bg-white/10">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center p-6">
            {open.error ? (
              <p className="text-sm text-white/70">{open.error}</p>
            ) : !url ? (
              <Skeleton className="aspect-[4/3] w-full max-w-[420px] bg-white/10" />
            ) : isImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={a.name} className="max-h-full max-w-full rounded-lg object-contain" />
            ) : (
              <div className="flex aspect-[4/3] w-full max-w-[420px] flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 text-sm text-white/60">
                <FileText className="size-8" aria-hidden />
                No preview for this file. Download it to open.
              </div>
            )}
          </div>
          <p className="pb-4 text-center text-xs text-white/50">The link works for 15 minutes.</p>
        </div>
      )}
    </Dialog>
  );
}

/** Insert a saved reply, save what you wrote as one, or delete one. */
function SavedReplies({ body, onInsert }: { body: string; onInsert: (text: string) => void }) {
  const toast = useToastStore((s) => s.push);
  const { data, isPending } = useSavedReplies();
  const add = useAddSavedReply();
  const del = useDeleteSavedReply();
  const [naming, setNaming] = useState(false);
  const [title, setTitle] = useState("");
  return (
    <>
      <DropdownMenu
        label="Saved replies"
        width={300}
        triggerClassName="rounded-md p-1.5 text-ink-muted hover:bg-black/5"
        trigger={<MessageSquareText className="size-4" aria-label="Saved replies" />}
        items={[
          ...(isPending ? [{ id: "loading", label: "Loading…", disabled: true, onSelect: () => {} }] : []),
          ...(data ?? []).map((r, i) => ({ id: r.id, label: r.title, section: i === 0 ? "Insert a saved reply" : undefined, onSelect: () => onInsert(r.body) })),
          ...(data && data.length === 0 ? [{ id: "none", label: "No saved replies yet", disabled: true, onSelect: () => {} }] : []),
          { id: "save", label: "Save what I wrote as a reply", icon: <BookmarkPlus className="size-4" />, divider: true, disabled: !body.trim(), onSelect: () => (setTitle(""), setNaming(true)) },
          ...(data ?? []).map((r) => ({
            id: `del-${r.id}`,
            label: `Delete “${r.title}”`,
            tone: "danger" as const,
            icon: <Trash2 className="size-4" />,
            onSelect: () =>
              del.mutate(r.id, {
                onSuccess: () => toast({ tone: "success", title: "Saved reply deleted", description: r.title }),
                onError: (e) => toast({ tone: "error", title: "Couldn’t delete it", description: errorMessage(e) }),
              }),
          })),
        ]}
      />
      <DecisionDialog
        open={naming}
        icon={<BookmarkPlus className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title="Save as a saved reply"
        description="The whole team can insert it into replies."
        confirmLabel="Save reply"
        confirmVariant="primary"
        confirmDisabled={title.trim().length < 2}
        loading={add.isPending}
        onCancel={() => setNaming(false)}
        onConfirm={() =>
          add.mutate(
            { title, body },
            {
              onSuccess: () => {
                setNaming(false);
                toast({ tone: "success", title: "Saved reply added", description: title.trim() });
              },
              onError: (e) => toast({ tone: "error", title: "Couldn’t save it", description: errorMessage(e) }),
            }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="saved-title">Name it</FieldLabel>
          <input id="saved-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Payment declined, first reply" className="h-11 w-full rounded-lg border border-line px-3 text-sm" />
        </div>
      </DecisionDialog>
    </>
  );
}

const OUTCOMES: [TicketOutcome, string, string][] = [
  ["fixed", "Fixed", "Her problem is solved"],
  ["not_fixed", "Closed without a fix", "Nothing more we can do, or she stopped replying"],
];

export function TicketDetailScreen({ id }: { id: string }) {
  const toast = useToastStore((s) => s.push);
  const { data: t, isPending, isError, error } = useTicket(id);
  const agents = useSupportAgents().data ?? [];
  const me = useCurrentAdmin().data;
  const update = useUpdateTicket();
  const assignToMe = useAssignToMe();
  const reply = useReply();
  const resolve = useResolveTicket();
  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [closing, setClosing] = useState("");
  const [outcome, setOutcome] = useState<TicketOutcome>("fixed");
  const [viewing, setViewing] = useState<{ a: Attachment; m: TicketMessage; url?: string; error?: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const back = (
    <Link href="/communications/support" className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-brand-500">
      <ArrowLeft className="size-4" aria-hidden /> Back to Support
    </Link>
  );
  if (isError)
    return (
      <div className="space-y-4">
        {back}
        <Card className="p-10 text-center text-sm text-ink-muted">{errorMessage(error)}</Card>
      </div>
    );
  if (isPending || !t)
    return (
      <div className="space-y-6">
        {back}
        <Skeleton className="h-28 rounded-card" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-[520px] rounded-card" />
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      </div>
    );

  const now = t.now;
  const first = t.member.name.split(" ")[0];
  const fail = (title: string, retry?: () => void) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e), action: retry ? { label: "Retry", onClick: retry } : undefined });
  const send = (andResolve: boolean) =>
    reply.mutate(
      { id: t.id, body, internal: mode === "note", attachments: mode === "note" ? [] : files, resolve: andResolve, outcome: "fixed" },
      {
        onSuccess: () => {
          setBody("");
          setFiles([]);
          toast({
            tone: "success",
            title: mode === "note" ? "Note added" : andResolve ? "Replied and resolved" : "Reply sent",
            description: mode === "note" ? "Only the team can see it" : `${first} gets it in the app${andResolve ? ", and the ticket is closed" : ""}`,
          });
        },
        onError: fail(mode === "note" ? "Couldn’t add the note" : "Couldn’t send", () => send(andResolve)),
      }
    );
  const assignee = t.assignee ?? agents.find((a) => a.id === t.assigneeId) ?? null;
  const resolved = t.status === "resolved";
  const priority = t.priority;
  const openAttachment = (a: Attachment, m: TicketMessage) => {
    if (a.url) return setViewing({ a, m, url: a.url });
    setViewing({ a, m });
    supportService
      .attachmentUrl(a.id)
      .then((url) => setViewing((v) => (v?.a.id === a.id ? { ...v, url } : v)))
      .catch((e) => setViewing((v) => (v?.a.id === a.id ? { ...v, error: errorMessage(e) } : v)));
  };
  const assign = (v: string) => {
    if (v === "__me") {
      assignToMe.mutate(t.id, { onSuccess: () => toast({ tone: "success", title: "Assigned to you", description: t.code }), onError: fail("Couldn’t take the ticket") });
      return;
    }
    update.mutate(
      { id: t.id, assigneeId: v || null },
      { onSuccess: () => toast({ tone: "success", title: v ? `Assigned to ${agents.find((a) => a.id === v)?.short ?? "them"}` : "Unassigned", description: t.code }), onError: fail("Couldn’t change the assignee") }
    );
  };

  return (
    <div className="space-y-6">
      {back}

      <Card className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
            {t.code}
            <TicketStatusBadge status={t.status} />
            {priority === "high" && <Badge tone="danger">High priority</Badge>}
            {t.overdue && !resolved && <Badge tone="danger">Overdue</Badge>}
            {resolved && t.outcome === "not_fixed" && <Badge tone="neutral">Closed without a fix</Badge>}
          </div>
          <h1 className="mt-2 font-heading text-2xl font-medium">{t.subject}</h1>
          <p className="mt-1 text-xs text-ink-muted">
            Opened {updatedAgo(t.createdAt, now).toLowerCase()} · {t.categoryName} · Raised from the {t.source}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OptionPicker
            label="Priority"
            value={priority}
            onChange={(p: TicketPriority) =>
              update.mutate({ id: t.id, priority: p }, { onSuccess: () => toast({ tone: "success", title: `Priority set to ${PRIORITY_LABEL[p]}`, description: t.code }), onError: fail("Couldn’t change the priority") })
            }
            trigger={`Priority: ${PRIORITY_LABEL[priority]}`}
            className="h-10 w-auto"
            menuClassName="w-[190px]"
            options={(["high", "normal", "low"] as const).map((p) => ({ value: p, label: PRIORITY_LABEL[p], icon: <span aria-hidden className={cn("size-2.5 rounded-full", PRIORITY_DOT[p])} /> }))}
          />
          <OptionPicker
            label="Assigned to"
            value={t.assigneeId ?? ""}
            onChange={assign}
            trigger={
              <span className="flex items-center gap-2">
                {assignee && <Avatar name={assignee.name} src={assignee.avatarUrl} className="size-6" />}
                {assignee?.short ?? (t.assigneeId ? "Staff" : "Unassigned")}
              </span>
            }
            className="h-10 w-auto"
            menuClassName="w-[260px]"
            align="end"
            searchPlaceholder="Search admins"
            options={[
              ...(t.assigneeId !== me?.id ? [{ value: "__me", label: "Assign to me" }] : []),
              { value: "", label: "Unassigned" },
              ...agents.map((p, i) => ({ value: p.id, label: p.name, description: p.role, divider: i === 0, icon: <Avatar name={p.name} src={p.avatarUrl} className="size-7" /> })),
            ]}
          />
          {!resolved && (
            <Button
              variant="dark"
              onClick={() => {
                setClosing("");
                setOutcome("fixed");
                setResolving(true);
              }}
            >
              Resolve ticket
            </Button>
          )}
        </div>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Section title="Conversation" aside={`${t.messages.length} ${t.messages.length === 1 ? "message" : "messages"}`}>
          <ul className="divide-y divide-line">
            {t.messages.map((m) => (
              <Message key={m.id} m={m} t={t} now={now} agents={agents} onOpen={(a) => openAttachment(a, m)} />
            ))}
          </ul>
          <div className="border-t border-line p-5">
            <div className="mb-3 flex gap-2" role="tablist" aria-label="Reply or note">
              {(
                [
                  ["reply", "Reply to member"],
                  ["note", "Internal note"],
                ] as const
              ).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={mode === v}
                  onClick={() => setMode(v)}
                  className={cn("h-8 rounded-md px-3 text-xs font-medium", mode === v ? (v === "note" ? "bg-[#c2701f] text-white" : "bg-brand-500 text-white") : "border border-line text-ink-muted hover:bg-surface-page")}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className={cn("rounded-xl border", mode === "note" ? "border-[#f3d9a8] bg-warning-soft/40" : "border-line")}>
              <Textarea
                ref={textRef}
                aria-label={mode === "note" ? "Internal note" : `Reply to ${first}`}
                rows={3}
                maxLength={5000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={mode === "note" ? "Only the team sees this…" : `Write your reply to ${first}…`}
                className="border-0 bg-transparent focus:ring-0"
              />
              {mode === "reply" && files.length > 0 && (
                <div className="flex flex-wrap gap-2 px-3 pb-2">
                  {files.map((f) => (
                    <span key={f.id} className="inline-flex items-center gap-1 rounded-md bg-surface-page px-2 py-1 text-xs">
                      <Paperclip className="size-3" aria-hidden /> {f.name}
                      <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((xs) => xs.filter((x) => x.id !== f.id))}>
                        <X className="size-3" aria-hidden />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">
                {mode === "reply" && (
                  <>
                    <button type="button" aria-label="Attach a file" onClick={() => fileRef.current?.click()} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
                      <Paperclip className="size-4" aria-hidden />
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      className="sr-only"
                      tabIndex={-1}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        if (f.size > FILE_MAX) {
                          toast({ tone: "error", title: "That file is too big", description: "Attach files under 10 MB." });
                          return;
                        }
                        setFiles((xs) => [...xs, { id: createId(), name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), url: URL.createObjectURL(f), contentType: f.type, file: f }]);
                      }}
                    />
                  </>
                )}
                <div className="relative">
                  <button type="button" aria-label="Add an emoji" aria-expanded={emojiOpen} onClick={() => setEmojiOpen(!emojiOpen)} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
                    <Smile className="size-4" aria-hidden />
                  </button>
                  {emojiOpen && (
                    <div className="absolute bottom-9 left-0 z-20 flex gap-1 rounded-lg border border-line bg-white p-1.5 shadow-lg">
                      {EMOJI.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            setBody((b) => `${b}${em}`);
                            setEmojiOpen(false);
                            textRef.current?.focus();
                          }}
                          className="rounded p-1 text-lg hover:bg-surface-page"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <SavedReplies body={body} onInsert={(text) => (setBody((b) => (b.trim() ? `${b}\n\n${text}` : text)), textRef.current?.focus())} />
                <span className="flex-1" />
                {mode === "reply" && !resolved && (
                  <Button variant="outline" disabled={!body.trim() || reply.isPending} onClick={() => send(true)}>
                    Send and resolve
                  </Button>
                )}
                <Button disabled={!body.trim()} loading={reply.isPending} onClick={() => send(false)} className={cn(mode === "note" && "bg-[#c2701f] hover:bg-[#a95f19]")}>
                  {mode === "note" ? "Add note" : "Send reply"}
                </Button>
              </div>
            </div>
            {resolved && <p className="mt-2 text-xs text-ink-subtle">This ticket is resolved. {first} can reopen it by replying.</p>}
          </div>
        </Section>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar name={t.member.name} src={t.member.avatarUrl} className="size-12" />
              <div>
                <p className="font-medium">{t.member.name}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-ink-subtle">
                  <Badge tone="violet">{planName(t.member.planLabel)}</Badge>
                  {t.member.since && `Member since ${new Date(t.member.since).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: TZ })}`}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <Row label="Email">{t.member.email || "—"}</Row>
              {t.member.phone && <Row label="Phone">{t.member.phone}</Row>}
              {t.member.location && <Row label="Location">{t.member.location}</Row>}
              {t.member.streakDays !== undefined && <Row label="Streak">{t.member.streakDays} days</Row>}
            </div>
            {t.member.id && (
              <Link href={`/members/${t.member.id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-500 hover:underline">
                View full profile <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
          </Card>

          <Section title="Ticket details">
            <div className="px-5 py-1">
              <Row label="Category">{t.categoryName}</Row>
              <Row label="Priority">
                <Badge tone={priority === "high" ? "danger" : "neutral"}>{PRIORITY_LABEL[priority]}</Badge>
              </Row>
              <Row label="Raised from">{t.source}</Row>
              <Row label="Created">{dateLong(t.createdAt)}</Row>
              <Row label="First reply">{t.firstReplyMinutes === null ? "Not yet" : minutesLabel(t.firstReplyMinutes)}</Row>
              <Row label="Assigned to">{assignee?.name ?? (t.assigneeId ? "Staff" : "Nobody yet")}</Row>
            </div>
          </Section>

          <Section title="Account snapshot">
            <div className="px-5 py-1">
              {t.member.membership && (
                <Row label="Membership">
                  <Badge tone={t.member.membership === "active" ? "success" : "warning"}>{t.member.membership === "active" ? "Active" : "Lapsed"}</Badge>
                </Row>
              )}
              <Row label="Plan">{t.member.planPrice ? `${t.member.planLabel} · ${t.member.planPrice}` : t.member.planLabel}</Row>
              {t.member.lastPayment && (
                <Row label="Last payment">
                  <span className={t.member.lastPayment.ok ? "" : "text-danger"}>
                    {t.member.lastPayment.ok ? "Paid" : "Declined"}
                    {t.member.lastPayment.amount !== undefined && ` ${formatMoney(t.member.lastPayment.amount, "NGN")}`} ·{" "}
                    {new Date(t.member.lastPayment.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })}
                  </span>
                </Row>
              )}
              {t.member.renewsAt && <Row label="Renews">{dateShort(t.member.renewsAt)}</Row>}
              {t.member.previousTickets !== undefined && <Row label="Previous tickets">{t.member.previousTickets} resolved</Row>}
            </div>
          </Section>
        </div>
      </div>

      <DecisionDialog
        open={resolving}
        icon={<CircleCheck className="size-5" aria-hidden />}
        tile="bg-success-soft text-success"
        title={`Resolve ${t.code}?`}
        description={`${t.member.name} is told the ticket is resolved and the thread closes. She can reopen it by replying.`}
        confirmLabel="Resolve ticket"
        loading={resolve.isPending}
        onCancel={() => setResolving(false)}
        onConfirm={() =>
          resolve.mutate(
            { id: t.id, closing, outcome },
            {
              onSuccess: () => {
                setResolving(false);
                toast({ tone: "success", icon: CircleCheck, title: outcome === "fixed" ? "Ticket resolved" : "Ticket closed without a fix", description: `${t.code} · ${first} has been told` });
              },
              onError: fail("Couldn’t resolve"),
            }
          )
        }
      >
        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">How did it end?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {OUTCOMES.map(([v, label, hint]) => (
              <label key={v} className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5", outcome === v ? "border-brand-500 bg-brand-50/40" : "border-line")}>
                <input type="radio" name="outcome" className="mt-1 size-4 accent-brand-500" checked={outcome === v} onChange={() => setOutcome(v)} />
                <span>
                  <span className="block text-sm font-medium text-ink">{label}</span>
                  <span className="block text-xs text-ink-subtle">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <FieldLabel htmlFor="closing">Add a closing message — optional</FieldLabel>
          <Textarea id="closing" rows={3} maxLength={5000} value={closing} onChange={(e) => setClosing(e.target.value)} placeholder={`Anything you want ${first} to see before the thread closes…`} />
        </div>
      </DecisionDialog>

      <Lightbox open={viewing} sender={viewing?.m.from === "admin" ? (viewing.m.authorName ?? "Support") : t.member.name} now={now} onClose={() => setViewing(null)} />
    </div>
  );
}
