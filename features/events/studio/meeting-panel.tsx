"use client";

import { ChevronLeft, ChevronUp, Hand, MessageSquareDashed, MoreVertical, Presentation, Search, SendHorizontal, Smile, UserMinus, Users, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";

export type Role = "broadcaster" | "on-stage" | "viewer";

export interface Participant {
  id: string;
  name: string;
  role: Role;
  handRaised: boolean;
  micOn: boolean;
  camOn: boolean;
  /** Still used as the camera feed in mock mode, and as the chat avatar. */
  avatarUrl?: string;
  you?: boolean;
}

export interface ChatMessage {
  id: string;
  from: string;
  avatarUrl?: string;
  to: string;
  text: string;
  at: number;
}

const EMOJI = ["👏", "🔥", "❤️", "😂", "🙌", "💯"];

interface PanelProps {
  tab: "chat" | "participants";
  onTab: (t: "chat" | "participants") => void;
  onClose: () => void;
  participants: Participant[];
  onAction: (id: string, action: "stage" | "lower" | "remove" | "viewer") => void;
  onLowerAll: () => void;
  messages: ChatMessage[];
  onSend: (text: string, to: string) => void;
}

export function MeetingPanel(p: PanelProps) {
  return (
    <aside aria-label="Chat and participants" className="flex min-h-[420px] w-full flex-col self-stretch rounded-2xl bg-[#1b1d23] p-3 text-white lg:max-h-[calc(100dvh-170px)] lg:w-[320px]">
      <div className="flex items-center gap-2">
        <div role="tablist" aria-label="Panel" className="flex flex-1 rounded-lg bg-[#121318] p-1">
          {(["chat", "participants"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={p.tab === t}
              onClick={() => p.onTab(t)}
              className={cn("h-8 flex-1 rounded-md text-xs capitalize", p.tab === t ? "bg-[#2a2c33] font-medium" : "text-white/60")}
            >
              {t}
            </button>
          ))}
        </div>
        <button type="button" aria-label="Close panel" onClick={p.onClose} className="rounded-md p-1.5 hover:bg-white/10">
          <X className="size-4" />
        </button>
      </div>
      {p.tab === "participants" ? <ParticipantsTab {...p} /> : <ChatTab {...p} />}
    </aside>
  );
}

function ParticipantsTab({ participants, onAction, onLowerAll }: PanelProps) {
  const [q, setQ] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const list = participants.filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase()));

  const groups: { id: string; title: string; people: Participant[] }[] = [
    { id: "hands", title: "Hand Raised", people: list.filter((x) => x.handRaised) },
    { id: "broadcaster", title: "Broadcaster", people: list.filter((x) => x.role === "broadcaster") },
    { id: "on-stage", title: "On-stage Participant", people: list.filter((x) => x.role === "on-stage") },
    { id: "viewer", title: "Viewer", people: list.filter((x) => x.role === "viewer") },
  ];

  const row = (x: Participant) => {
    const items = [
      ...(x.role === "viewer"
        ? [{ id: "stage", label: "Bring on Stage", icon: <Presentation className="size-4" />, onSelect: () => onAction(x.id, "stage") }]
        : x.role === "on-stage"
          ? [{ id: "viewer", label: "Move to viewers", icon: <Users className="size-4" />, onSelect: () => onAction(x.id, "viewer") }]
          : []),
      ...(x.handRaised ? [{ id: "lower", label: "Lower Hand", icon: <Hand className="size-4" />, onSelect: () => onAction(x.id, "lower") }] : []),
      ...(!x.you ? [{ id: "remove", label: "Remove Participant", tone: "danger" as const, icon: <UserMinus className="size-4" />, onSelect: () => onAction(x.id, "remove") }] : []),
    ];
    return (
      <li key={x.id} className="flex h-10 items-center gap-2 px-3 text-xs">
        <span className="flex-1 truncate">
          {x.name}
          {x.you && " (You)"}
        </span>
        {x.handRaised && (
          <span className="flex size-6 items-center justify-center rounded-full bg-white/10" aria-label="Hand raised">
            <Hand className="size-3" />
          </span>
        )}
        {items.length > 0 && (
          <DropdownMenu
            theme="dark"
            label={`Actions for ${x.name}`}
            triggerClassName="flex size-6 items-center justify-center rounded hover:bg-white/10"
            trigger={<MoreVertical className="size-4" />}
            items={items}
          />
        )}
      </li>
    );
  };

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3">
      {expanded && (
        <button type="button" onClick={() => setExpanded(null)} className="flex items-center gap-1 text-sm font-medium">
          <ChevronLeft className="size-4" /> Participants
        </button>
      )}
      <label className="relative block">
        <span className="sr-only">Search participants</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find what you're looking for"
          className="h-9 w-full rounded-lg bg-[#121318] pl-9 pr-3 text-xs text-white placeholder:text-white/40"
        />
      </label>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {groups
          .filter((g) => g.people.length > 0 && (!expanded || g.id === expanded))
          .map((g) => {
            const isCollapsed = collapsed.has(g.id);
            return (
              <section key={g.id} className="rounded-lg border border-white/10">
                <header className="flex h-10 items-center gap-1 px-3 text-xs">
                  <h3 className="flex-1">
                    {g.title} ({g.people.length})
                  </h3>
                  <DropdownMenu
            theme="dark"
                    label={`${g.title} actions`}
                    triggerClassName="flex size-6 items-center justify-center rounded hover:bg-white/10"
                    trigger={<MoreVertical className="size-4" />}
                    items={[
                      { id: "all", label: "View all", onSelect: () => setExpanded(g.id) },
                      ...(g.id === "hands" ? [{ id: "lower", label: "Lower all hands", onSelect: onLowerAll }] : []),
                    ]}
                  />
                  <button
                    type="button"
                    aria-label={isCollapsed ? `Expand ${g.title}` : `Collapse ${g.title}`}
                    aria-expanded={!isCollapsed}
                    onClick={() =>
                      setCollapsed((s) => {
                        const n = new Set(s);
                        if (n.has(g.id)) n.delete(g.id);
                        else n.add(g.id);
                        return n;
                      })
                    }
                    className="flex size-6 items-center justify-center rounded hover:bg-white/10"
                  >
                    <ChevronUp className={cn("size-4 transition-transform", isCollapsed && "rotate-180")} />
                  </button>
                </header>
                {!isCollapsed && <ul className="border-t border-white/10">{(expanded ? g.people : g.people.slice(0, 3)).map(row)}</ul>}
              </section>
            );
          })}
        {list.length === 0 && <p className="py-8 text-center text-xs text-white/50">No one matches “{q}”.</p>}
      </div>
    </div>
  );
}

function ChatTab({ messages, onSend, participants }: PanelProps) {
  const [text, setText] = useState("");
  const [to, setTo] = useState("Everyone");
  const listRef = useRef<HTMLUListElement>(null);
  const recipients = useMemo(() => ["Everyone", ...participants.filter((x) => !x.you).map((x) => x.name)], [participants]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    onSend(t, to);
    setText("");
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
  };

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col">
      {messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <MessageSquareDashed className="size-16 text-white/20" strokeWidth={1} aria-hidden />
          <p className="mt-4 text-lg font-medium">Start a conversation</p>
          <p className="mt-1 text-xs text-white/60">There are no messages here yet. Start a conversation by sending a message.</p>
        </div>
      ) : (
        <ul ref={listRef} aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-1 py-2">
          {messages.map((m) => (
            <li key={m.id} className="flex gap-3">
              <Avatar name={m.from} src={m.avatarUrl} className="size-8" />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">{m.from}</span>
                  <time className="shrink-0 text-[11px] text-white/40" dateTime={new Date(m.at).toISOString()}>
                    {new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                  </time>
                </p>
                {m.to !== "Everyone" && <p className="text-[11px] text-brand-200">to {m.to} (private)</p>}
                <p className="mt-0.5 break-words text-sm text-white/70">{m.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center gap-2 text-xs text-white/60">
        To
        <select
          aria-label="Send to"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-6 rounded bg-brand-500 px-2 text-[11px] text-white"
        >
          {recipients.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>
      <form
        className="mt-2 flex items-center gap-2 rounded-lg bg-[#121318] px-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label className="sr-only" htmlFor="chat-input">
          Send a message
        </label>
        <input
          id="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Send a message..."
          className="h-10 min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-white/40"
        />
        <DropdownMenu
            theme="dark"
          label="Insert emoji"
          triggerClassName="text-white/60 hover:text-white"
          trigger={<Smile className="size-4" />}
          items={EMOJI.map((e) => ({ id: e, label: e, onSelect: () => setText((t) => t + e) }))}
        />
        <button type="submit" aria-label="Send" disabled={!text.trim()} className="text-white/60 hover:text-white disabled:opacity-40">
          <SendHorizontal className="size-4" />
        </button>
      </form>
    </div>
  );
}
