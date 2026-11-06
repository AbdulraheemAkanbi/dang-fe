"use client";

import { LikeButton, useLikeToggle } from "@/components/ui/like-button";
import { useToggleRoomLike } from "../hooks/use-live";
import {
  Bookmark,
  CalendarDays,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  Square,
  DoorOpen,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatRelativeShort } from "@/lib/format";
import { formatUpcomingWhen } from "../lib/format-when";
import type { LiveRoom } from "../type";
import { AvatarStack, PersonAvatar } from "./person-avatar";
import { RoomMenu } from "./room-menu";

interface LiveSessionCardProps {
  room: LiveRoom;
  onJoin: (room: LiveRoom) => void;
  onEnd: (room: LiveRoom) => void;
}

/** Post-style shell shared by live + upcoming sessions (avatar rail, body, meta row). */
export function LiveSessionCard({ room, onJoin, onEnd }: LiveSessionCardProps) {
  const isLive = room.status === "live";
  const [reminded, setReminded] = useState(false);
  const toggleLike = useToggleRoomLike();
  const like = useLikeToggle({ liked: Boolean(room.likedByMe), count: room.likeCount, toggle: () => toggleLike.mutateAsync(room.id) });

  return (
    <article className="rounded-xl border border-line bg-white p-4">
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <PersonAvatar
            name={room.hostName}
            src={room.hostAvatarUrl}
            size={36}
          />
          <span aria-hidden className="mt-2 w-px flex-1 bg-line" />
        </div>

        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-ink">
              {room.hostName}
            </h3>
            <div className="flex items-center gap-2 text-sm text-ink-muted">
              <span>{formatRelativeShort(room.createdAt)}</span>
              <RoomMenu
                label="Session actions"
                triggerClassName="rounded p-1 hover:bg-surface-page"
                items={[
                  ...(isLive
                    ? [
                        {
                          id: "join",
                          label: "Join live",
                          icon: DoorOpen,
                          onSelect: () => onJoin(room),
                        },
                      ]
                    : []),
                  {
                    id: "end",
                    label: isLive ? "End session" : "Cancel session",
                    icon: Square,
                    tone: "danger" as const,
                    onSelect: () => onEnd(room),
                  },
                ]}
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </RoomMenu>
            </div>
          </header>

          {isLive ? (
            <div className="mt-2 rounded-xl bg-gradient-to-br from-[#C33FD6] to-[#D24FDF] p-4 text-white">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5342F] px-2.5 py-0.5 text-[11px] font-bold tracking-wide">
                <span className="size-1.5 rounded-full bg-white" /> LIVE
              </span>
              <h4 className="mt-3 text-base font-medium">{room.title}</h4>
              <p className="mt-1 text-xs text-white/80">
                Hosted by {room.hostName}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs text-white/90">
                  <AvatarStack people={room.speakers} size={22} />
                  {room.listenerCount} Listening
                </span>
                <button
                  type="button"
                  onClick={() => onJoin(room)}
                  className="rounded-full bg-white/25 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/35"
                >
                  Join Live
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 rounded-xl bg-brand-50 p-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
                <span className="size-1.5 rounded-full bg-white" /> UPCOMING
              </span>
              <h4 className="mt-3 text-base font-medium text-ink">
                {room.title}
              </h4>
              <p className="mt-1 text-xs text-ink-muted">
                Hosted by {room.hostName}
              </p>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
                <CalendarDays className="size-3.5" aria-hidden />
                {formatUpcomingWhen(room.startsAt)}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs text-ink-muted">
                  <AvatarStack people={room.speakers} size={22} />
                  {room.interestedCount} Interested
                </span>
                <Button
                  size="md"
                  variant="primary"
                  aria-pressed={reminded}
                  onClick={() => setReminded((v) => !v)}
                  className="rounded-full px-5"
                >
                  {reminded ? "Reminder set" : "Remind Me"}
                </Button>
              </div>
            </div>
          )}

          {/* Likes are the admin's own; the rest of the row is display-only. */}
          <div className="mt-3 flex items-center justify-between text-ink">
            <div className="flex items-center gap-3">
              <LikeButton liked={like.liked} onClick={like.onClick} label="session" />
              <MessageCircle className="size-5" aria-hidden />
              <Repeat2 className="size-5" aria-hidden />
            </div>
            <div className="flex items-center gap-3" aria-hidden>
              <Bookmark className="size-5" />
              <Send className="size-5" />
            </div>
          </div>
        </div>
      </div>

      <div
        className={cn("mt-1 flex items-center gap-2 text-xs text-ink-muted")}
      >
        <AvatarStack people={room.speakers.slice(0, 2)} size={20} max={2} />
        <span>
          {room.replyCount} replies • {like.count} {like.count === 1 ? "Like" : "Likes"}
        </span>
      </div>
    </article>
  );
}
