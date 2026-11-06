"use client";

import { Bell, BellRing, CalendarDays, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import {
  useChat,
  useInnerCircleUi,
  useMessages,
  useSchedules,
  useSendMessage,
  useToggleReaction,
  useToggleScheduleReminder,
} from "../hooks/use-inner-circle";
import { Composer, MessageList } from "./chat";

const TZ = "Africa/Lagos";
const scheduleWhen = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-CA", { timeZone: TZ }).replace(/-/g, "/")} at ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TZ })}`;
};

function CircleMark() {
  return (
    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-100">
      <span className="size-7 rounded-full bg-[linear-gradient(180deg,#8a84ee_50%,#5f55ec_50%)]" />
    </span>
  );
}

export function ConversationsScreen() {
  const { data: chat } = useChat();
  const { data: messages, isPending } = useMessages();
  const { data: schedules } = useSchedules();
  const toggleReminder = useToggleScheduleReminder();
  const send = useSendMessage();
  const react = useToggleReaction();
  const openMeeting = useInnerCircleUi((s) => s.setMeetingOpen);
  const [schedulesOpen, setSchedulesOpen] = useState(true);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  const shown = (messages ?? []).filter(
    (m) => !q || m.body.toLowerCase().includes(q) || m.author.name.toLowerCase().includes(q) || m.attachments.some((a) => a.label.toLowerCase().includes(q))
  );
  const count = messages?.length ?? 0;
  const pendingReminders = schedules?.filter((s) => !s.reminder).length ?? 0;

  // Keep the newest message in view when one arrives.
  useEffect(() => {
    if (!q) endRef.current?.scrollIntoView({ block: "end" });
  }, [count, q]);

  return (
    <div className="grid items-start gap-0 overflow-hidden rounded-card border border-line bg-white lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-surface-page/60 lg:min-h-[640px] lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-5">
          <h2 className="font-heading text-xl font-medium">Chats</h2>
        </div>
        <button type="button" aria-current="true" className="flex w-full items-center gap-3 border-r-2 border-brand-500 bg-brand-50 px-4 py-4 text-left">
          <CircleMark />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-[15px] font-medium text-ink">{chat?.name ?? "Inner Circle"}</span>
              {chat && (
                <time className="text-xs text-ink-subtle">
                  {new Date(chat.lastMessageAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ })}
                </time>
              )}
            </span>
            <span className="block text-sm text-ink-muted">{chat?.subtitle ?? "Exclusive Members"}</span>
          </span>
        </button>

        <div className="mt-4 border-t border-line px-5 pt-5">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-lg font-medium">Schedules</h2>
            {pendingReminders > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-danger-soft text-[11px] text-danger" title="Schedules without a reminder">
                {pendingReminders}
              </span>
            )}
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
              {schedules?.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                    <CalendarDays className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">{s.title}</span>
                    <span className="block text-xs text-ink-muted">{scheduleWhen(s.at)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleReminder.mutate(s.id)}
                    aria-pressed={s.reminder}
                    aria-label={s.reminder ? `Turn off reminder for ${s.title}` : `Remind me about ${s.title}`}
                    className={cn("rounded-md p-1.5 hover:bg-black/5", s.reminder ? "text-brand-500" : "text-ink-subtle")}
                  >
                    {s.reminder ? <BellRing className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
                  </button>
                </li>
              ))}
              {schedules?.length === 0 && <li className="py-4 text-xs text-ink-subtle">Nothing scheduled.</li>}
            </ul>
          )}
        </div>
      </aside>

      <section aria-label="Inner Circle chat" className="flex min-w-0 flex-col">
        <header className="flex items-center gap-3 border-b border-line px-6 py-4">
          <CircleMark />
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-lg font-medium">{chat?.name ?? "Inner Circle"}</h2>
            <p className="text-sm text-ink-muted">
              {chat ? `${chat.people} People • ${chat.totalMessages} Chats Total` : " "}
            </p>
          </div>
          {searching ? (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search messages"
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
        </header>

        <div className="max-h-[640px] min-h-[420px] flex-1 overflow-y-auto px-6 py-6">
          {isPending ? (
            <Skeleton className="h-96" />
          ) : shown.length === 0 ? (
            <p className="py-16 text-center text-sm text-ink-subtle">{q ? "No messages match your search." : "No messages yet. Say hello 👋"}</p>
          ) : (
            <MessageList messages={shown} onReact={(messageId, emoji) => react.mutate({ messageId, emoji })} />
          )}
          <div ref={endRef} />
        </div>

        <Card className="m-4 mt-0 border-0 p-2 shadow-none">
          <Composer label="Message the Inner Circle" onSend={(input) => send.mutateAsync(input)} sending={send.isPending} onVideo={() => openMeeting(true)} />
        </Card>
      </section>
    </div>
  );
}
