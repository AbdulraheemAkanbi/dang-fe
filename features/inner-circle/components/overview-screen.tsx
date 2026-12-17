"use client";

import { CalendarDays, Flag, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useCircleChat, useIcOverview, useInnerCircleUi, useSendMessage, useToggleReaction } from "../hooks/use-inner-circle";
import type { IcStat } from "../types";
import { Composer, MessageList } from "./chat";
import { AvatarRow, MeetingHighlight, meetingWhen } from "./meeting-card";
import { MembersPanel } from "./members-panel";

const STAT_STYLE: Record<IcStat["id"], { icon: typeof Users; tone: "brand" | "pink" | "success" | "warning" }> = {
  members: { icon: Users, tone: "brand" },
  sessions: { icon: CalendarDays, tone: "pink" },
  strikes: { icon: Flag, tone: "warning" },
  pending: { icon: UserPlus, tone: "success" },
};

const ROW_TINT = ["bg-[#eeeef6]", "bg-[#fbf1f4]", "bg-[#eaf4f1]", "bg-[#eaf4f1]"] as const;

function ViewAll({ href }: { href: string }) {
  return (
    <Link href={href} className="rounded-md bg-surface-page px-3 py-1.5 text-xs font-medium text-ink hover:bg-line">
      View All
    </Link>
  );
}

export function OverviewScreen() {
  const openMeeting = useInnerCircleUi((s) => s.setMeetingOpen);
  const send = useSendMessage();
  const react = useToggleReaction();
  const { data, isPending, error } = useIcOverview();
  const chat = useCircleChat();
  const recent = chat.messages.filter((m) => m.body || m.imageUrl).slice(-20);
  // The list scrolls inside a fixed-height card: keep the newest message in view.
  const scroller = useRef<HTMLDivElement>(null);
  /** False once she scrolls up to read, so loading photos don't pull her back down. */
  const atBottom = useRef(true);
  const toBottom = () => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  const lastId = recent.at(-1)?.id;
  useEffect(() => {
    atBottom.current = true;
    toBottom();
  }, [lastId]);
  const onReact = (messageId: string, emoji: string) => {
    const mine = chat.messages.find((m) => m.id === messageId)?.reactions.find((r) => r.emoji === emoji)?.mine ?? false;
    react.mutate({ messageId, emoji, on: !mine });
  };
  const [first, ...rest] = data?.upcoming ?? [];

  return (
    <div className="space-y-5">
      {error && <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">Couldn’t load the circle: {errorMessage(error)}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isPending
          ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32" />)
          : data?.stats.map((s) => (
              <StatCard
                key={s.id}
                label={s.label}
                value={s.value.toLocaleString("en-NG")}
                icon={STAT_STYLE[s.id].icon}
                tone={STAT_STYLE[s.id].tone}
              />
            ))}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card className="flex h-[640px] flex-col overflow-hidden">
          <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-[15px] font-medium">Recent Conversations</h2>
            <ViewAll href="/community/inner-circle/conversations" />
          </div>
          <div
            ref={scroller}
            onScroll={(e) => {
              const el = e.currentTarget;
              atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
            onLoadCapture={() => atBottom.current && toBottom()}
            className="min-h-0 flex-1 overflow-y-auto px-5 py-5"
          >
            {chat.isPending ? (
              <Skeleton className="h-64" />
            ) : chat.error ? (
              <p className="py-10 text-center text-sm text-ink-subtle">Couldn’t open the circle chat: {errorMessage(chat.error)}</p>
            ) : recent.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-subtle">No messages yet.</p>
            ) : (
              <MessageList messages={recent} onReact={onReact} />
            )}
          </div>
          <div className="shrink-0 border-t border-line p-5">
            <Composer label="Message the Inner Circle" onSend={(input) => send.mutateAsync(input)} sending={send.isPending} onVideo={() => openMeeting(true)} />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-[15px] font-medium">Upcoming</h2>
            <ViewAll href="/community/inner-circle/meetings" />
          </div>
          <div className="space-y-4 p-5">
            {isPending ? (
              <Skeleton className="h-80" />
            ) : !first ? (
              <p className="py-10 text-center text-sm text-ink-subtle">No sessions scheduled.</p>
            ) : (
              <>
                <MeetingHighlight meeting={first} label="Upcoming circle session" />
                {rest.map((m, i) => (
                  <Link
                    key={m.id}
                    href="/community/inner-circle/meetings"
                    className={cn("flex items-center justify-between gap-3 rounded-xl px-4 py-4 hover:brightness-[0.98]", ROW_TINT[i % ROW_TINT.length])}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{m.title}</span>
                      <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                        <CalendarDays className="size-3.5" aria-hidden /> {meetingWhen(m.startsAt, true)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-ink-muted">
                      <AvatarRow urls={m.interestedAvatars.slice(0, 2)} /> {m.interested} interested
                    </span>
                  </Link>
                ))}
              </>
            )}
          </div>
        </Card>
      </div>

      <MembersPanel compact />
    </div>
  );
}
