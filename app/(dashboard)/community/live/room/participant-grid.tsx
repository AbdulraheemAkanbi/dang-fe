"use client";

import { ChevronLeft, ChevronRight, Mic, MicOff } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { PersonAvatar } from "../components/person-avatar";
import { ROLE_LABEL } from "../hooks/use-room-session";
import type { RoomParticipant } from "../type";

export const GRID_PAGE_SIZE = 12;

function Tile({ p }: { p: RoomParticipant }) {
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
