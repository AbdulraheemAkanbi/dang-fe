import { ChevronLeft, Users } from "lucide-react";
import Link from "next/link";
import { PersonAvatar } from "../components/person-avatar";
import type { LiveRoomDetail } from "../type";

export function RoomHeader({ room }: { room: LiveRoomDetail }) {
  return (
    <header className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-3">
      <div className="flex items-start gap-4">
        <Link
          href={`/community/spaces/${room.spaceId}/live-sessions`}
          className="mt-1 inline-flex items-center gap-1 rounded-full border border-white/25 px-3 py-1.5 text-xs text-white hover:bg-white/10"
        >
          <ChevronLeft className="size-3.5" aria-hidden /> Back to Space
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-medium text-white">
            {room.title}
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-white/70">
            <PersonAvatar
              name={room.hostName}
              src={room.hostAvatarUrl}
              size={28}
            />
            <span>Hosted by {room.hostName}</span>
            <span aria-hidden>·</span>
            <span>
              {room.spaceName} ({room.spaceCategory})
            </span>
          </p>
        </div>
      </div>
      <div className="mt-1 flex shrink-0 items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white">
          <Users className="size-3.5" aria-hidden />{" "}
          {room.listenerCount > 0
            ? room.listenerCount
            : room.participants.length}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5342F] px-3 py-1 text-xs font-bold text-white">
          <span className="size-1.5 rounded-full bg-white" /> LIVE
        </span>
      </div>
    </header>
  );
}
