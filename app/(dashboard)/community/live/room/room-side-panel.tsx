"use client";

import {
  ChevronDown,
  ChevronUp,
  Hand,
  Mic,
  MicOff,
  MoreVertical,
  Search,
  Send,
  Smile,
  UserMinus,
  Users,
  X,
  MessageSquare,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { PersonAvatar } from "../components/person-avatar";
import { RoomMenu, type RoomMenuItem } from "../components/room-menu";
import type { RoomSession } from "../hooks/use-room-session";
import type { ChatAudience, RoomParticipant } from "../type";

export type PanelTab = "chat" | "participants";

interface RoomSidePanelProps {
  tab: PanelTab;
  session: RoomSession;
  onTab: (t: PanelTab) => void;
  onClose: () => void;
}

export function RoomSidePanel({
  tab,
  session,
  onTab,
  onClose,
}: RoomSidePanelProps) {
  return (
    <aside
      aria-label="Room panel"
      className="flex min-h-0 w-full flex-col border-l border-white/10 bg-[#0F131B] lg:w-[360px]"
    >
      <div className="flex items-center gap-2 p-4">
        <div
          role="tablist"
          className="grid flex-1 grid-cols-2 rounded-lg bg-white/5 p-1 text-sm"
        >
          {(["chat", "participants"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => onTab(t)}
              className={cn(
                "rounded-md py-2 capitalize",
                tab === t
                  ? "bg-white/10 font-medium text-white"
                  : "text-white/60 hover:text-white"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Close panel"
          onClick={onClose}
          className="rounded p-1.5 text-white/80 hover:bg-white/10"
        >
          <X className="size-5" />
        </button>
      </div>
      {tab === "chat" ? (
        <ChatPanel session={session} />
      ) : (
        <ParticipantsPanel session={session} />
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ chat */

function ChatPanel({ session }: { session: RoomSession }) {
  const [text, setText] = useState("");
  const [audience, setAudience] = useState<ChatAudience>("everyone");
  const endRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage } = session;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const submit = (): void => {
    if (!text.trim()) return;
    sendMessage(text, audience);
    setText("");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="flex size-20 items-center justify-center rounded-3xl bg-white/10 text-white/50">
              <MessageSquare className="size-9" aria-hidden />
            </span>
            <h3 className="mt-5 text-lg font-semibold text-white">
              Start a conversation
            </h3>
            <p className="mt-2 max-w-64 text-sm text-white/50">
              There are no messages here yet. Start a conversation by sending a
              message.
            </p>
          </div>
        ) : (
          <ul className="space-y-6 py-3" aria-live="polite">
            {messages.map((m) => (
              <li key={m.id} className="flex gap-3">
                <PersonAvatar name={m.authorName} src={m.avatarUrl} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium text-white">
                      {m.authorName}
                    </span>
                    <span className="shrink-0 text-xs text-white/40">
                      {m.sentAt}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-sm text-white/60">
                    {m.text}
                  </p>
                </div>
              </li>
            ))}
            <div ref={endRef} />
          </ul>
        )}
      </div>

      <div className="space-y-2 p-4 pt-2">
        <div className="flex items-center gap-2 text-sm text-white/60">
          To
          <RoomMenu
            theme="dark"
            placement="top"
            align="start"
            label="Message audience"
            triggerClassName="inline-flex items-center gap-1.5 rounded bg-[#4F3FD6] px-2.5 py-1 text-white"
            items={[
              {
                id: "everyone",
                label: "Everyone",
                icon: Users,
                onSelect: () => setAudience("everyone"),
              },
              {
                id: "speakers",
                label: "Speakers only",
                icon: Mic,
                onSelect: () => setAudience("speakers"),
              },
            ]}
          >
            <Users className="size-3.5" aria-hidden />
            {audience === "everyone" ? "Everyone" : "Speakers"}
            <ChevronDown className="-rotate-90 size-3" aria-hidden />
          </RoomMenu>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-center gap-2 rounded-lg bg-white/5 px-3"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Send a message…"
            aria-label="Message"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
          />
          <button
            type="button"
            aria-label="Add emoji"
            className="text-white/60 hover:text-white"
          >
            <Smile className="size-5" />
          </button>
          <button
            type="submit"
            aria-label="Send message"
            disabled={!text.trim()}
            className="text-white/70 hover:text-white disabled:opacity-30"
          >
            <Send className="size-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- participants */

function ParticipantsPanel({ session }: { session: RoomSession }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const match = useMemo(
    () =>
      (p: RoomParticipant): boolean =>
        !q || p.name.toLowerCase().includes(q),
    [q]
  );
  const { groups } = session;

  const raised = groups.handRaised.filter(match);
  const hosts = groups.host.filter(match);
  const speakers = groups.speakers.filter(match);
  const listeners = groups.listeners.filter((p) => !p.handRaised).filter(match);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
      <label className="relative block">
        <span className="sr-only">Search participants</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50"
          aria-hidden
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find what you’re looking for"
          className="h-11 w-full rounded-lg bg-white/5 pl-10 pr-3 text-sm text-white outline-none placeholder:text-white/40"
        />
      </label>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        <Group
          title="Hand Raised"
          count={raised.length}
          items={raised}
          session={session}
          menu={[
            {
              id: "lower-all",
              label: "Lower all hands",
              icon: Hand,
              onSelect: session.lowerAllHands,
            },
          ]}
        />
        <Group title="Host" items={hosts} session={session} />
        <Group
          title="Speaker"
          items={speakers}
          session={session}
          menu={[
            {
              id: "mute-all",
              label: "Mute all speakers",
              icon: MicOff,
              onSelect: session.muteAllSpeakers,
            },
          ]}
        />
        <Group
          title="Listeners"
          count={listeners.length}
          items={listeners}
          session={session}
        />
      </div>
    </div>
  );
}

interface GroupProps {
  title: string;
  count?: number;
  items: RoomParticipant[];
  session: RoomSession;
  menu?: RoomMenuItem[];
}

function Group({ title, count, items, session, menu }: GroupProps) {
  const [open, setOpen] = useState(true);
  if (title === "Hand Raised" && items.length === 0) return null;
  return (
    <section className="rounded-lg border border-white/10">
      <header className="flex items-center justify-between px-3 py-2.5 text-sm text-white">
        <span>
          {title}
          {count !== undefined ? ` (${count})` : ""}
        </span>
        <span className="flex items-center gap-2">
          {menu && (
            <RoomMenu
              theme="dark"
              label={`${title} actions`}
              items={menu}
              triggerClassName="rounded p-0.5 text-white/70 hover:bg-white/10"
            >
              <MoreVertical className="size-4" aria-hidden />
            </RoomMenu>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${title}`}
            onClick={() => setOpen((o) => !o)}
            className="rounded p-0.5 text-white/70 hover:bg-white/10"
          >
            {open ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </button>
        </span>
      </header>
      {open && (
        <ul className="border-t border-white/10">
          {items.length === 0 && (
            <li className="px-3 py-3 text-xs text-white/40">No one here yet</li>
          )}
          {items.map((p) => (
            <Row key={p.id} p={p} session={session} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Row({ p, session }: { p: RoomParticipant; session: RoomSession }) {
  const items: RoomMenuItem[] = [
    ...(p.role !== "listener" && !p.muted
      ? [
          {
            id: "mute",
            label: "Mute User",
            icon: MicOff,
            onSelect: () => session.muteUser(p.id),
          },
        ]
      : []),
    ...(p.handRaised
      ? [
          {
            id: "lower",
            label: "Lower Hand",
            icon: Hand,
            onSelect: () => session.lowerHand(p.id),
          },
        ]
      : []),
    ...(p.isSelf
      ? []
      : [
          {
            id: "remove",
            label: "Remove User",
            icon: UserMinus,
            tone: "danger" as const,
            onSelect: () => session.removeUser(p.id),
          },
        ]),
  ];
  return (
    <li className="flex items-center gap-2 px-3 py-2.5 text-sm text-white">
      <span className="min-w-0 flex-1 truncate">{p.name}</span>
      <span
        className="flex size-6 items-center justify-center rounded-full bg-white/10 text-white/70"
        aria-label={p.handRaised ? "Hand raised" : p.muted ? "Muted" : "Mic on"}
      >
        {p.handRaised ? (
          <Hand className="size-3.5" />
        ) : p.muted ? (
          <MicOff className="size-3.5" />
        ) : (
          <Mic className="size-3.5 text-[#3DDC84]" />
        )}
      </span>
      {items.length > 0 ? (
        <RoomMenu
          theme="dark"
          label={`Actions for ${p.name}`}
          items={items}
          triggerClassName="rounded p-0.5 text-white/70 hover:bg-white/10"
        >
          <MoreVertical className="size-4" aria-hidden />
        </RoomMenu>
      ) : (
        <span className="size-5" />
      )}
    </li>
  );
}
