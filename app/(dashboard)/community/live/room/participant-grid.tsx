"use client";

import { ChevronLeft, ChevronRight, Mic, MicOff, MonitorUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { PersonAvatar } from "../components/person-avatar";
import { ROLE_LABEL } from "../hooks/use-room-session";
import type { RoomParticipant } from "../type";

export const GRID_PAGE_SIZE = 12;

/** Plays a Daily video track. Your own camera is mirrored, like a mirror; shared screens never are. */
function TrackVideo({ track, mirror, fit = "cover", className }: { track: MediaStreamTrack; mirror?: boolean; fit?: "cover" | "contain"; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = new MediaStream([track]);
    void el.play().catch(() => undefined);
  }, [track]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={cn("size-full", fit === "cover" ? "object-cover" : "object-contain", mirror && "-scale-x-100", className)}
    />
  );
}

function Tile({ p, compact }: { p: RoomParticipant; compact?: boolean }) {
  if (p.videoTrack) {
    return (
      <li className={cn("relative min-h-0 overflow-hidden rounded-2xl bg-[#111822]", compact && "aspect-video w-44 shrink-0", p.speaking && "ring-4 ring-[#6C47F5]")}>
        <TrackVideo track={p.videoTrack} mirror={p.isSelf} />
        <span className="absolute right-2 top-2 rounded-full bg-black/50 p-1" aria-label={p.muted ? "Muted" : "Mic on"}>
          {p.muted ? <MicOff className="size-4 text-[#F0605D]" aria-hidden /> : <Mic className="size-4 text-[#3DDC84]" aria-hidden />}
        </span>
        <p className="absolute bottom-2 left-2 max-w-[80%] truncate rounded-md bg-black/50 px-2 py-0.5 text-xs text-white">
          {p.name} · {ROLE_LABEL[p.role]}
        </p>
      </li>
    );
  }
  if (compact) {
    return (
      <li className="relative flex aspect-video w-44 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#111822]">
        <PersonAvatar name={p.name} src={p.avatarUrl} size={44} className={cn(p.speaking && "ring-4 ring-[#6C47F5] ring-offset-2 ring-offset-[#111822]")} />
        <p className="mt-1.5 max-w-full truncate px-2 text-xs text-white">{p.name}</p>
        <span className="absolute right-2 top-2" aria-label={p.muted ? "Muted" : "Mic on"}>
          {p.muted ? <MicOff className="size-4 text-[#F0605D]" aria-hidden /> : <Mic className="size-4 text-[#3DDC84]" aria-hidden />}
        </span>
      </li>
    );
  }
  return (
    <li className="relative flex min-h-0 flex-col items-center justify-center rounded-2xl bg-[#111822] px-2 py-3">
      <span
        className="absolute right-3 top-3"
        aria-label={p.muted ? "Muted" : "Mic on"}
      >
        {p.muted ? (
          <MicOff className="size-5 text-[#F0605D]" aria-hidden />
        ) : (
          <Mic className="size-5 text-[#3DDC84]" aria-hidden />
        )}
      </span>
      <PersonAvatar
        name={p.name}
        src={p.avatarUrl}
        size={96}
        className={cn(
          p.speaking &&
            "ring-4 ring-[#6C47F5] ring-offset-2 ring-offset-[#111822]"
        )}
      />
      <p className="mt-3 max-w-full truncate text-sm text-white">{p.name}</p>
      <p className="mt-1 text-xs text-white/70">{ROLE_LABEL[p.role]}</p>
    </li>
  );
}

export function ParticipantGrid({
  participants,
}: {
  participants: RoomParticipant[];
}) {
  const [page, setPage] = useState(0);
  const sharer = participants.find((p) => p.screenTrack);

  // Someone is sharing: their screen takes the stage, people move to a strip below.
  if (sharer?.screenTrack) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
          <TrackVideo track={sharer.screenTrack} fit="contain" />
          <p className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
            <MonitorUp className="size-3.5" aria-hidden />
            {sharer.isSelf ? "You are sharing your screen" : `${sharer.name} is sharing their screen`}
          </p>
        </div>
        <ul aria-label="People in the room" className="flex shrink-0 gap-3 overflow-x-auto pb-1">
          {participants.map((p) => (
            <Tile key={p.id} p={p} compact />
          ))}
        </ul>
      </div>
    );
  }
  const pages = Math.max(1, Math.ceil(participants.length / GRID_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = participants.slice(
    current * GRID_PAGE_SIZE,
    (current + 1) * GRID_PAGE_SIZE
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <ul className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4 lg:grid-rows-3 lg:overflow-visible">
        {slice.map((p) => (
          <Tile key={p.id} p={p} />
        ))}
      </ul>

      {pages > 1 && (
        <nav
          aria-label="Participant pages"
          className="flex items-center justify-center gap-3 text-white/70"
        >
          <button
            type="button"
            aria-label="Previous page"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
            className="disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Page ${i + 1}`}
              aria-current={i === current}
              onClick={() => setPage(i)}
              className={cn(
                "size-2 rounded-full",
                i === current ? "bg-white" : "bg-white/40"
              )}
            />
          ))}
          <button
            type="button"
            aria-label="Next page"
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
            className="disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
