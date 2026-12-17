"use client";

import { ArrowLeft, Bell, BellOff, MessageSquarePlus, Phone, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { FilterChips } from "@/components/ui/filter-chips";
import { Skeleton } from "@/components/ui/skeleton";
import { Composer, MessageList } from "@/features/inner-circle/components/chat";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { errorMessage } from "@/services/core/api-error";
import { useConversation, useConversations, useMarkRead, useMuteConversation, useOpenConversation, usePeople, useReactDm, useSendDm, useStartCall } from "../hooks/use-messages";
import type { ConversationKind, ConversationSummary } from "../types";

type Filter = ConversationKind | "all" | "unread";
const TZ = "Africa/Lagos";

/** "09:41" today, "Yesterday", else "12 Oct". */
function listTime(iso: string) {
  const d = new Date(iso);
  const key = (t: Date) => t.toLocaleDateString("en-CA", { timeZone: TZ });
  const today = new Date();
  if (key(d) === key(today)) return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  if (key(d) === key(new Date(today.getTime() - 86_400_000))) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
}

function NewMessageDialog({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (kind: ConversationKind, id: string) => void }) {
  const [q, setQ] = useState("");
  const debounced = useDebouncedValue(q, 200);
  const { data, isPending } = usePeople(debounced, open);
  const team = data?.filter((p) => p.kind === "team") ?? [];
  const members = data?.filter((p) => p.kind === "member") ?? [];
  const row = (p: NonNullable<typeof data>[number]) => (
    <li key={`${p.kind}-${p.id}`}>
      <button type="button" onClick={() => onPick(p.kind, p.id)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface-page">
        <Avatar name={p.name} src={p.avatarUrl} className="size-9" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
          <span className="block text-xs text-ink-subtle">{p.subtitle}</span>
        </span>
      </button>
    </li>
  );
  return (
    <Dialog open={open} onClose={onClose} label="New message" placement="center" className="w-full max-w-[460px]">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-lg font-medium">New message</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="p-4">
        <label className="flex h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm focus-within:border-brand-500">
          <Search className="size-4 text-ink-subtle" aria-hidden />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members or the team" aria-label="Search people" className="min-w-0 flex-1 outline-none" />
        </label>
      </div>
      <div className="max-h-[420px] overflow-y-auto px-2 pb-3">
        {isPending ? (
          <Skeleton className="mx-2 h-40" />
        ) : data?.length ? (
          <>
            {team.length > 0 && <p className="px-3 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">Team</p>}
            <ul>{team.map(row)}</ul>
            {members.length > 0 && <p className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">Members</p>}
            <ul>{members.map(row)}</ul>
          </>
        ) : (
          <p className="px-3 py-8 text-center text-sm text-ink-subtle">Nobody matches “{debounced}”.</p>
        )}
      </div>
    </Dialog>
  );
}

function ConversationRow({ c, active, onSelect }: { c: ConversationSummary; active: boolean; onSelect: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={active || undefined}
        className={cn("flex w-full items-center gap-3 border-r-2 px-4 py-3.5 text-left", active ? "border-brand-500 bg-brand-50" : "border-transparent hover:bg-white")}
      >
        <Avatar name={c.with.name} src={c.with.avatarUrl} className="size-11" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className={cn("truncate text-[15px] text-ink", c.unread ? "font-semibold" : "font-medium")}>{c.with.name}</span>
            <time dateTime={c.lastAt} className={cn("shrink-0 text-xs", c.unread ? "font-medium text-brand-500" : "text-ink-subtle")}>
              {listTime(c.lastAt)}
            </time>
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-sm", c.unread ? "text-ink" : "text-ink-muted")}>
              {c.lastFromMe && "You: "}
              {c.preview}
            </span>
            {c.muted && <BellOff className="size-3.5 shrink-0 text-ink-subtle" aria-label="Muted" />}
            {c.unread > 0 && (
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-semibold text-white" aria-label={`${c.unread} unread`}>
                {c.unread}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

export function MessagesScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToastStore((s) => s.push);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const list = useConversations(debounced, filter);
  const counts = useConversations("", "all");
  const selectedId = params.get("c");
  const convo = useConversation(selectedId);
  const markRead = useMarkRead();
  const send = useSendDm();
  const react = useReactDm();
  const mute = useMuteConversation();
  const openWith = useOpenConversation();
  const call = useStartCall();
  /** The tab opens on the click (so it isn't blocked), then goes to the room once the API answers. */
  const startCall = (id: string) => {
    const tab = window.open("", "_blank");
    call.mutate(id, {
      onSuccess: ({ url }) => {
        if (tab) tab.location.href = url;
        else window.location.href = url;
      },
      onError: (e) => {
        tab?.close();
        toast({ tone: "error", title: "Couldn’t start the call", description: errorMessage(e) });
      },
    });
  };
  const [picking, setPicking] = useState(false);
  const [threadQuery, setThreadQuery] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const select = (id: string | null) => {
    setThreadQuery(null);
    router.replace(id ? `${pathname}?c=${id}` : pathname, { scroll: false });
  };

  // Opening a conversation (by click or by link) clears its unread count.
  const unread = counts.data?.find((c) => c.id === selectedId)?.unread ?? 0;
  useEffect(() => {
    if (selectedId && unread > 0) markRead.mutate(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, unread]);

  // "?to=member:m3" from elsewhere opens (or starts) that conversation.
  const to = params.get("to");
  useEffect(() => {
    if (!to) return;
    const [kind, personId] = to.split(":");
    if ((kind === "member" || kind === "team") && personId)
      openWith.mutate({ kind, personId }, { onSuccess: (id) => select(id), onError: () => toast({ tone: "error", title: "Couldn’t open that conversation" }) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);

  const messages = convo.data?.messages ?? [];
  const q = threadQuery?.trim().toLowerCase() ?? "";
  const shown = q ? messages.filter((m) => m.body.toLowerCase().includes(q)) : messages;
  useEffect(() => {
    if (!q) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, selectedId, q]);

  const all = counts.data ?? [];
  const c = convo.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-[30px] font-medium">Messages</h1>
        <p className="mt-1 text-sm text-ink-muted">Direct messages with members and the admin team.</p>
      </div>

      <div className="grid overflow-hidden rounded-card border border-line bg-white lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={cn("border-line bg-surface-page/60 lg:block lg:min-h-[680px] lg:border-r", selectedId && "hidden")}>
          <div className="flex items-center justify-between px-5 pb-3 pt-5">
            <h2 className="font-heading text-xl font-medium">Chats</h2>
            <button type="button" onClick={() => setPicking(true)} aria-label="New message" className="flex size-9 items-center justify-center rounded-lg bg-brand-500 text-white hover:bg-brand-700">
              <MessageSquarePlus className="size-4" aria-hidden />
            </button>
          </div>
          <div className="space-y-3 px-4 pb-3">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm focus-within:border-brand-500">
              <Search className="size-4 text-ink-subtle" aria-hidden />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search messages" aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent outline-none" />
            </label>
            <FilterChips
              ariaLabel="Which conversations"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "member", label: "Members", count: all.filter((x) => x.kind === "member").length || undefined },
                { value: "team", label: "Team", count: all.filter((x) => x.kind === "team").length || undefined },
                { value: "unread", label: "Unread", count: all.filter((x) => x.unread > 0).length },
              ]}
            />
          </div>
          {list.isPending ? (
            <Skeleton className="m-4 h-64" />
          ) : list.data?.length ? (
            <ul className="divide-y divide-line/70">
              {list.data.map((s) => (
                <ConversationRow key={s.id} c={s} active={s.id === selectedId} onSelect={() => select(s.id)} />
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-ink-subtle">{debounced ? "No conversations match." : filter === "unread" ? "You are all caught up." : "No conversations yet."}</p>
          )}
        </aside>

        <section aria-label="Conversation" className={cn("min-w-0 flex-col lg:flex", selectedId ? "flex" : "hidden")}>
          {!selectedId ? (
            <div className="flex min-h-[680px] flex-col items-center justify-center gap-3 p-10 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                <MessageSquarePlus className="size-6" aria-hidden />
              </span>
              <p className="font-heading text-lg font-medium">Pick a conversation</p>
              <p className="max-w-[320px] text-sm text-ink-muted">Choose someone on the left, or start a new message to any member or anyone on the team.</p>
              <button type="button" onClick={() => setPicking(true)} className="mt-2 h-10 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-700">
                New message
              </button>
            </div>
          ) : convo.isError ? (
            <p className="p-10 text-center text-sm text-ink-muted">This conversation doesn’t exist any more.</p>
          ) : !c ? (
            <Skeleton className="m-6 h-[600px]" />
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-line px-5 py-4">
                <button type="button" onClick={() => select(null)} aria-label="Back to chats" className="rounded-md p-1 hover:bg-black/5 lg:hidden">
                  <ArrowLeft className="size-5" aria-hidden />
                </button>
                <Avatar name={c.with.name} src={c.with.avatarUrl} className="size-11" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-heading text-lg font-medium">{c.with.name}</h2>
                  <p className="flex items-center gap-2 text-sm text-ink-muted">
                    <Badge tone={c.kind === "team" ? "brand" : "violet"}>{c.kind === "team" ? "Team" : "Member"}</Badge>
                    {c.with.subtitle}
                    {c.with.memberId && (
                      <Link href={`/members/${c.with.memberId}`} className="text-brand-500 hover:underline">
                        View profile
                      </Link>
                    )}
                  </p>
                </div>
                {threadQuery !== null ? (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
                    <input
                      autoFocus
                      value={threadQuery}
                      onChange={(e) => setThreadQuery(e.target.value)}
                      placeholder="Search this chat"
                      aria-label="Search this chat"
                      className="h-10 w-48 rounded-lg border border-line pl-9 pr-8 text-sm focus:border-brand-500 focus:outline-none"
                    />
                    <button type="button" onClick={() => setThreadQuery(null)} aria-label="Close search" className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink">
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setThreadQuery("")} aria-label="Search this chat" className="rounded-md p-2 text-ink hover:bg-black/5">
                    <Search className="size-5" aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Call ${c.with.name}`}
                  title="Audio or video call (opens in a new tab)"
                  disabled={call.isPending}
                  onClick={() => startCall(c.id)}
                  className="rounded-md p-2 text-ink hover:bg-black/5 disabled:opacity-50"
                >
                  <Phone className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-pressed={c.muted}
                  aria-label={c.muted ? "Unmute" : "Mute"}
                  title={c.muted ? "Unmute" : "Mute: it stops counting towards the badge"}
                  onClick={() => mute.mutate({ id: c.id, muted: !c.muted }, { onSuccess: () => toast({ tone: "success", title: c.muted ? "Unmuted" : "Muted", description: c.with.name }) })}
                  className="rounded-md p-2 text-ink hover:bg-black/5"
                >
                  {c.muted ? <BellOff className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}
                </button>
              </header>

              <div className="max-h-[560px] min-h-[420px] flex-1 overflow-y-auto px-6 py-6">
                {shown.length === 0 ? (
                  <p className="py-16 text-center text-sm text-ink-subtle">{q ? "No messages match your search." : `This is the start of your conversation with ${c.with.name.split(" ")[0]}. Say hello 👋`}</p>
                ) : (
                  <MessageList
                    messages={shown}
                    mineId={c.meId}
                    onReact={(messageId, emoji) =>
                      react.mutate({ id: c.id, messageId, emoji, on: !messages.find((m) => m.id === messageId)?.reactions.find((r) => r.emoji === emoji)?.mine })
                    }
                  />
                )}
                <div ref={endRef} />
              </div>

              <div className="m-4 mt-0 p-2">
                <Composer
                  key={c.id}
                  label={`Message ${c.with.name}`}
                  placeholder={`Message ${c.with.name.split(" ")[0]}…`}
                  sending={send.isPending}
                  onSend={(input) => send.mutateAsync({ id: c.id, input })}
                />
              </div>
            </>
          )}
        </section>
      </div>

      <NewMessageDialog
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(kind, personId) =>
          openWith.mutate(
            { kind, personId },
            {
              onSuccess: (id) => {
                setPicking(false);
                select(id);
              },
              onError: () => toast({ tone: "error", title: "Couldn’t start the conversation", description: "Please try again." }),
            }
          )
        }
      />
    </div>
  );
}
