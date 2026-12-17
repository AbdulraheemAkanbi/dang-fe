"use client";

import { Bell, BellRing, CalendarDays, ChevronDown, Copy, Flag, Menu, MessageSquare, MoreHorizontal, Pin, PinOff, RefreshCw, Search, Settings, Star, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import {
  useChatSearch,
  useCircleChat,
  useCircleSettings,
  useDeleteMessage,
  useIcMembers,
  useInnerCircleUi,
  useMeetings,
  usePinMessage,
  useRestoreMessage,
  useSendMessage,
  useStarMessage,
  useStarred,
  useSyncChat,
  useToggleReaction,
} from "../hooks/use-inner-circle";
import type { ChatMessage, IcMember } from "../types";
import { Composer, dayLabel, MessageList } from "./chat";
import { firstName, useCircleMemberActions } from "./member-actions";

const ALL_MEMBERS = { search: "", status: "all" as const, sort: "name" as const, page: 1, pageSize: 100 };
const preview = (m: ChatMessage) => m.body || (m.imageUrl ? "Photo" : m.attachments.map((a) => a.label).join(", "));
const toolBtn = "rounded-md p-1.5 text-ink-muted hover:bg-black/5 hover:text-ink";

/** Hover toolbar on a message: message her privately, pin, star, and the rest under ⋯. */
function MessageActions({ m, member, actions }: { m: ChatMessage; member?: IcMember; actions: ReturnType<typeof useCircleMemberActions> }) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const pin = usePinMessage();
  const star = useStarMessage();
  const del = useDeleteMessage();
  const restore = useRestoreMessage();
  const first = firstName(m.author.name);
  const togglePin = () =>
    pin.mutate(
      { id: m.id, pinned: !m.pinned },
      {
        onSuccess: () => toast({ tone: "success", icon: m.pinned ? PinOff : Pin, title: m.pinned ? "Message unpinned" : "Pinned to the top of the circle", description: m.pinned ? undefined : "Every member sees it above the chat." }),
        onError: (e) => toast({ tone: "error", title: "Couldn’t change the pin", description: errorMessage(e) }),
      }
    );
  const items: DropdownMenuItem[] = [
    { id: "pin", label: m.pinned ? "Unpin message" : "Pin message", icon: m.pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />, onSelect: togglePin },
    ...(m.body
      ? [
          {
            id: "copy",
            label: "Copy text",
            icon: <Copy className="size-4" aria-hidden />,
            onSelect: () =>
              void navigator.clipboard.writeText(m.body).then(
                () => toast({ tone: "success", title: "Copied" }),
                () => toast({ tone: "error", title: "Couldn’t copy", description: "Your browser blocked the clipboard." })
              ),
          },
        ]
      : []),
    ...(member
      ? [
          { id: "dm", label: `Message ${first} privately`, icon: <MessageSquare className="size-4" aria-hidden />, onSelect: () => router.push(`/messages?to=member:${member.id}`) },
          member.mutedUntil
            ? { id: "muted", label: `${first} is muted`, disabled: true, icon: <Bell className="size-4" aria-hidden />, onSelect: () => undefined }
            : { id: "mute", label: `Mute ${first} for 24h`, icon: <Bell className="size-4" aria-hidden />, onSelect: () => actions.mute(member) },
          { id: "strike", label: `Give ${first} a strike`, icon: <Flag className="size-4" aria-hidden />, onSelect: () => actions.askStrike(member, m.body) },
        ]
      : []),
    {
      id: "delete",
      label: "Delete for everyone",
      tone: "danger",
      divider: true,
      icon: <Trash2 className="size-4" aria-hidden />,
      onSelect: () =>
        del.mutate(m.id, {
          onSuccess: () => toast({ tone: "success", icon: Trash2, title: "Message deleted for everyone", action: { label: "Undo", onClick: () => restore.mutate(m.id) } }),
          onError: (e) => toast({ tone: "error", title: "Couldn’t delete it", description: errorMessage(e) }),
        }),
    },
    ...(member ? [{ id: "remove", label: "Remove from circle", tone: "danger" as const, icon: <X className="size-4" aria-hidden />, onSelect: () => actions.askRemove([member]) }] : []),
  ];
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-line bg-white p-0.5 shadow-sm">
      {member && (
        <button type="button" onClick={() => router.push(`/messages?to=member:${member.id}`)} aria-label={`Message ${first} privately`} title={`Message ${first} privately`} className={toolBtn}>
          <MessageSquare className="size-4" aria-hidden />
        </button>
      )}
      <button type="button" onClick={togglePin} aria-label={m.pinned ? "Unpin message" : "Pin message"} title={m.pinned ? "Unpin" : "Pin"} className={cn(toolBtn, m.pinned && "text-brand-500")}>
        <Pin className={cn("size-4", m.pinned && "fill-current")} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => star.mutate({ id: m.id, starred: !m.starred }, { onError: (e) => toast({ tone: "error", title: "Couldn’t star it", description: errorMessage(e) }) })}
        aria-pressed={Boolean(m.starred)}
        aria-label={m.starred ? "Unstar message" : "Star message"}
        title={m.starred ? "Unstar" : "Star (only you see it)"}
        className={cn(toolBtn, m.starred && "text-[#f0a30a]")}
      >
        <Star className={cn("size-4", m.starred && "fill-current")} aria-hidden />
      </button>
      <DropdownMenu
        label={`More actions for ${m.author.name}’s message`}
        width={220}
        triggerClassName="rounded-md bg-brand-50 p-1.5 text-brand-500 hover:bg-brand-100"
        trigger={<MoreHorizontal className="size-4" aria-hidden />}
        items={items}
      />
    </div>
  );
}

const TZ = "Africa/Lagos";
const scheduleWhen = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-CA", { timeZone: TZ }).replace(/-/g, "/")} at ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TZ })}`;
};

/** The circle's photo from Circle settings, or the two-tone mark until one is set. */
function CircleMark({ photoUrl }: { photoUrl?: string }) {
  return (
    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="" className="size-full object-cover" />
      ) : (
        <span className="size-7 rounded-full bg-[linear-gradient(180deg,#8a84ee_50%,#5f55ec_50%)]" />
      )}
    </span>
  );
}

export function ConversationsScreen() {
  const toast = useToastStore((s) => s.push);
  const { messages, summary: chat, isPending, error } = useCircleChat();
  const profile = useCircleSettings().data;
  const circleName = profile?.name || chat?.name || "Inner Circle";
  const { data: upcoming } = useMeetings("upcoming");
  const { data: starred } = useStarred();
  const send = useSendMessage();
  const react = useToggleReaction();
  const sync = useSyncChat();
  const openMeeting = useInnerCircleUi((s) => s.setMeetingOpen);
  const openSettings = useInnerCircleUi((s) => s.setSettingsOpen);
  const { data: members } = useIcMembers(ALL_MEMBERS);
  const byId = new Map((members?.items ?? []).map((m) => [m.id, m]));
  const memberActions = useCircleMemberActions();
  const pinned = messages.filter((m) => m.pinned);
  const [pinIndex, setPinIndex] = useState(0);
  const shownPin = pinned[pinIndex % Math.max(1, pinned.length)];
  const [schedulesOpen, setSchedulesOpen] = useState(true);
  const [starsOpen, setStarsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 300);
  const search = useChatSearch(q);
  const endRef = useRef<HTMLDivElement>(null);
  const loaded = new Set(messages.map((m) => m.id));

  const jumpTo = (id: string) => {
    if (!loaded.has(id)) return toast({ tone: "info", title: "That message is further back", description: "Only the latest 100 messages are loaded here." });
    setQuery("");
    setSearching(false);
    requestAnimationFrame(() => {
      const el = document.getElementById(`msg-${id}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.animate([{ backgroundColor: "rgb(238 240 253)" }, { backgroundColor: "transparent" }], { duration: 1600 });
    });
  };

  const onReact = (messageId: string, emoji: string) => {
    const mine = messages.find((m) => m.id === messageId)?.reactions.find((r) => r.emoji === emoji)?.mine ?? false;
    react.mutate({ messageId, emoji, on: !mine }, { onError: (e) => toast({ tone: "error", title: "Couldn’t react", description: errorMessage(e) }) });
  };

  const count = messages.length;
  const lastId = messages.at(-1)?.id;
  const showingSearch = searching && q.length >= 2;

  // Keep the newest message in view when one arrives.
  useEffect(() => {
    if (!showingSearch) endRef.current?.scrollIntoView({ block: "end" });
  }, [count, lastId, showingSearch]);

  const resync = () =>
    sync.mutate(undefined, {
      onSuccess: (r) => toast({ tone: "success", title: "Chat members re-synced", description: `${r.added} added, ${r.removed} taken out.` }),
      onError: (e) => toast({ tone: "error", title: "Couldn’t re-sync", description: errorMessage(e) }),
    });

  return (
    <div className="grid items-start gap-0 overflow-hidden rounded-card border border-line bg-white lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-surface-page/60 lg:min-h-[640px] lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-5">
          <h2 className="font-heading text-xl font-medium">Chats</h2>
          <DropdownMenu
            label="Chat options"
            width={230}
            triggerClassName="rounded-md p-1 text-ink hover:bg-black/5"
            trigger={<Menu className="size-5" aria-hidden />}
            items={[
              { id: "settings", label: "Circle settings", icon: <Settings className="size-4" aria-hidden />, onSelect: () => openSettings(true) },
              { id: "search", label: "Search messages", icon: <Search className="size-4" aria-hidden />, onSelect: () => setSearching(true) },
              { id: "meeting", label: "Schedule a session", icon: <CalendarDays className="size-4" aria-hidden />, onSelect: () => openMeeting(true) },
              { id: "sync", label: "Re-sync chat members", divider: true, icon: <RefreshCw className="size-4" aria-hidden />, onSelect: resync },
            ]}
          />
        </div>
        <button type="button" aria-current="true" className="flex w-full items-center gap-3 border-r-2 border-brand-500 bg-brand-50 px-4 py-4 text-left">
          <CircleMark photoUrl={profile?.photoUrl} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-[15px] font-medium text-ink">{circleName}</span>
              {chat?.lastMessageAt && (
                <time className="text-xs text-ink-subtle">{new Date(chat.lastMessageAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ })}</time>
              )}
            </span>
            <span className="block text-sm text-ink-muted">Exclusive Members</span>
          </span>
        </button>

        <div className="mt-4 border-t border-line px-5 pt-5">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-lg font-medium">Schedules</h2>
            <button type="button" onClick={() => openMeeting(true)} aria-label="Add a schedule" className="ml-auto rounded-md p-1 text-ink hover:bg-black/5">
              <span aria-hidden className="text-xl leading-none">+</span>
            </button>
            <button
              type="button"
              onClick={() => setSchedulesOpen((o) => !o)}
              aria-expanded={schedulesOpen}
              aria-label={schedulesOpen ? "Collapse schedules" : "Expand schedules"}
              className="rounded-md p-1 text-ink hover:bg-black/5"
            >
              <ChevronDown className={cn("size-5 transition-transform", !schedulesOpen && "-rotate-90")} aria-hidden />
            </button>
          </div>
          {schedulesOpen && (
            <ul className="mt-3 divide-y divide-line">
              {upcoming?.items.slice(0, 6).map((s) => (
                <li key={s.id}>
                  <Link href="/community/inner-circle/meetings" className="flex items-center gap-3 py-3 hover:opacity-80">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                      <CalendarDays className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{s.title}</span>
                      <span className="block text-xs text-ink-muted">{scheduleWhen(s.startsAt)}</span>
                    </span>
                    <span className="flex items-center gap-1 text-xs text-ink-subtle" title="Members who asked for a reminder">
                      <BellRing className="size-3.5" aria-hidden /> {s.interested}
                    </span>
                  </Link>
                </li>
              ))}
              {upcoming?.items.length === 0 && <li className="py-4 text-xs text-ink-subtle">Nothing scheduled.</li>}
            </ul>
          )}
        </div>

        <div className="mt-2 border-t border-line px-5 py-5">
          <button type="button" onClick={() => setStarsOpen((o) => !o)} aria-expanded={starsOpen} className="flex w-full items-center gap-2 text-left">
            <Star className="size-4 text-[#f0a30a]" aria-hidden />
            <h2 className="font-heading text-lg font-medium">Starred</h2>
            <span className="text-xs text-ink-subtle">{starred?.length ?? 0}</span>
            <ChevronDown className={cn("ml-auto size-5 transition-transform", !starsOpen && "-rotate-90")} aria-hidden />
          </button>
          {starsOpen && (
            <ul className="mt-3 space-y-1">
              {starred?.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => jumpTo(h.id)} className="-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-2 text-left hover:bg-white">
                    <span className="block text-xs font-medium text-ink">{h.author.name}</span>
                    <span className="line-clamp-2 text-xs text-ink-muted">{h.body || "Attachment"}</span>
                  </button>
                </li>
              ))}
              {starred?.length === 0 && <li className="text-xs text-ink-subtle">Star a message to keep it here. Only you see your stars.</li>}
            </ul>
          )}
        </div>
      </aside>

      <section aria-label="Inner Circle chat" className="flex min-w-0 flex-col">
        <header className="flex items-center gap-3 border-b border-line px-6 py-4">
          <CircleMark photoUrl={profile?.photoUrl} />
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-lg font-medium">{circleName}</h2>
            <p className="text-sm text-ink-muted">
              {chat ? (
                <>
                  {chat.people} People <span aria-hidden className="mx-1.5 text-ink-subtle">•</span> {chat.activeNow} Active now
                </>
              ) : (
                " "
              )}
            </p>
          </div>
          {searching ? (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search all messages"
                aria-label="Search messages"
                className="h-10 w-56 rounded-lg border border-line pl-9 pr-8 text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSearching(false);
                }}
                aria-label="Close search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setSearching(true)} aria-label="Search messages" className="rounded-md p-2 text-ink hover:bg-black/5">
              <Search className="size-5" aria-hidden />
            </button>
          )}
          <button type="button" onClick={() => openSettings(true)} aria-label="Circle settings" className="rounded-md p-2 text-ink hover:bg-black/5">
            <Settings className="size-5" aria-hidden />
          </button>
        </header>

        {shownPin && !showingSearch && (
          <div className="flex items-center gap-3 border-b border-line bg-brand-50/60 px-6 py-2.5">
            <Pin className="size-4 shrink-0 fill-current text-brand-500" aria-hidden />
            <button type="button" onClick={() => jumpTo(shownPin.id)} className="min-w-0 flex-1 text-left">
              <span className="block text-xs font-medium text-brand-500">Pinned message{pinned.length > 1 ? ` ${(pinIndex % pinned.length) + 1} of ${pinned.length}` : ""}</span>
              <span className="block truncate text-sm text-ink">
                <span className="font-medium">{shownPin.author.name}:</span> {preview(shownPin)}
              </span>
            </button>
            {pinned.length > 1 && (
              <button type="button" onClick={() => setPinIndex((i) => i + 1)} className="text-xs font-medium text-brand-500 hover:underline">
                Next
              </button>
            )}
            <UnpinButton id={shownPin.id} />
          </div>
        )}

        <div className="max-h-[640px] min-h-[420px] flex-1 overflow-y-auto px-6 py-6">
          {showingSearch ? (
            search.isPending ? (
              <Skeleton className="h-48" />
            ) : search.error ? (
              <p className="py-16 text-center text-sm text-danger">{errorMessage(search.error)}</p>
            ) : search.data?.items.length === 0 ? (
              <p className="py-16 text-center text-sm text-ink-subtle">No messages match “{q}”.</p>
            ) : (
              <ul className="divide-y divide-line">
                {search.data?.items.map((h) => (
                  <li key={h.id}>
                    <button type="button" onClick={() => jumpTo(h.id)} className="block w-full py-3 text-left hover:bg-surface-page">
                      <span className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-ink">{h.author.name}</span>
                        <time className="text-xs text-ink-subtle">{dayLabel(h.at)}</time>
                        {h.starred && <Star className="size-3.5 fill-[#f0a30a] text-[#f0a30a]" aria-label="Starred" />}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-sm text-ink-muted">{h.body}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : isPending ? (
            <Skeleton className="h-96" />
          ) : error ? (
            <p className="py-16 text-center text-sm text-danger">Couldn’t open the circle chat: {errorMessage(error)}</p>
          ) : messages.length === 0 ? (
            <p className="py-16 text-center text-sm text-ink-subtle">No messages yet. Say hello 👋</p>
          ) : (
            <MessageList messages={messages} onReact={onReact} renderActions={(m) => <MessageActions m={m} member={byId.get(m.author.id)} actions={memberActions} />} />
          )}
          <div ref={endRef} />
        </div>

        {memberActions.dialogs}
        <Card className="m-4 mt-0 border-0 p-2 shadow-none">
          <Composer label="Message the Inner Circle" onSend={(input) => send.mutateAsync(input)} sending={send.isPending} onVideo={() => openMeeting(true)} />
        </Card>
      </section>
    </div>
  );
}

function UnpinButton({ id }: { id: string }) {
  const pin = usePinMessage();
  const toast = useToastStore((s) => s.push);
  return (
    <button
      type="button"
      onClick={() =>
        pin.mutate({ id, pinned: false }, { onSuccess: () => toast({ tone: "success", icon: PinOff, title: "Message unpinned" }), onError: (e) => toast({ tone: "error", title: "Couldn’t unpin it", description: errorMessage(e) }) })
      }
      aria-label="Unpin this message"
      className="rounded-md p-1 text-ink-muted hover:bg-black/5 hover:text-ink"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}
