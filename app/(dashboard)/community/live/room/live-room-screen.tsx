"use client";

import { ExternalLink, PhoneOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EndSessionDialog,
  LeaveMenu,
} from "@/features/events/studio/meeting-stage";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import {
  useJoinLiveRoom,
  useLiveRoom,
  useStopLiveRoom,
} from "../hooks/use-live";
import type { LiveRoomDetail } from "../type";
import { RoomEndedOverlay } from "./room-ended-overlay";

const SHELL = "fixed inset-0 flex flex-col bg-[#130B24] text-white";

export function LiveRoomScreen({
  roomId,
  spaceId,
}: {
  roomId: string;
  spaceId?: string;
}) {
  const { data, isLoading, isError, refetch } = useLiveRoom(roomId, spaceId);

  if (isLoading) {
    return (
      <div
        className={`${SHELL} items-center justify-center`}
        role="status"
        aria-live="polite"
      >
        <span className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <p className="mt-3 text-sm text-white/60">Opening room…</p>
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className={`${SHELL} items-center justify-center gap-3 text-center`}>
        <p>We couldn’t open this live room.</p>
        <Button variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (data.status === "ended") {
    return (
      <div className={SHELL}>
        <RoomHeader room={data} />
        <RoomEndedOverlay spaceId={data.spaceId} />
      </div>
    );
  }
  // Not started yet: wait here, then join on the start time (the room also polls for going live).
  if (data.status === "upcoming" && now < new Date(data.startsAt).getTime()) {
    return <WaitingRoom room={data} now={now} />;
  }
  // A new key starts a fresh call after an error.
  return <Stage key={attempt} room={data} spaceId={spaceId} onRetry={() => setAttempt((n) => n + 1)} />;
}

/** The live room is Daily's own call screen in a frame (like the events studio): video, chat, people, hands and host controls come from it. */
function Stage({ room }: { room: LiveRoomDetail }) {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const join = useJoinLiveRoom();
  const stop = useStopLiveRoom();
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ended, setEnded] = useState(room.status === "ended");

  const spaceHref = `/community/spaces/${room.spaceId}/live-sessions`;

  const start = () => {
    setError(null);
    join.mutate(
      { spaceId: room.spaceId, roomId: room.id },
      {
        onSuccess: ({ url }) => setRoomUrl(url),
        onError: (e) => setError(errorMessage(e)),
      },
    );
  };

  const endSession = () =>
    stop.mutate(
      { spaceId: room.spaceId, roomId: room.id },
      {
        onSuccess: () => {
          setConfirmEnd(false);
          setEnded(true);
        },
        onError: (e) =>
          push({
            tone: "error",
            title: "Couldn’t end the session",
            description: errorMessage(e),
          }),
      },
    );

  if (!roomUrl) {
    return (
      <div
        className={`${SHELL} items-center justify-center gap-4 p-6 text-center`}
      >
        <h1 className="text-2xl font-medium">{room.title}</h1>
        <p className="text-white/70">Hosted by {room.hostName}</p>
        {error && (
          <p
            role="alert"
            className="max-w-md rounded-lg bg-red-500/20 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </p>
        )}
        <Button variant="primary" loading={join.isPending} onClick={start}>
          Join live room
        </Button>
        <Link
          href={spaceHref}
          className="text-sm text-white/50 hover:text-white"
        >
          Back to live sessions
        </Link>
        {ended && <RoomEndedOverlay spaceId={room.spaceId} />}
      </div>
    );
  }

  return (
    <div className={`${SHELL} gap-3 p-3 lg:p-4`}>
      <header className="flex flex-wrap items-center gap-3">
        <p className="mr-auto min-w-0 truncate text-sm text-white/70">
          {room.title}
        </p>
        <a
          href={roomUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10"
        >
          <ExternalLink className="size-4" aria-hidden /> Open in a new tab
        </a>
        <button
          type="button"
          onClick={() => setLeaveOpen((o) => !o)}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-danger px-4 text-sm font-medium hover:bg-danger/90"
        >
          <PhoneOff className="size-4" aria-hidden /> Leave or end
        </button>
      </header>
      <iframe
        title={`${room.title} live room`}
        src={roomUrl}
        allow="camera; microphone; fullscreen; speaker; display-capture; autoplay; clipboard-write"
        className="min-h-0 w-full flex-1 rounded-xl border-0 bg-[#121318]"
      />
      <LeaveMenu
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onLeave={() => router.push(spaceHref)}
        onEnd={() => {
          setLeaveOpen(false);
          setConfirmEnd(true);
        }}
      />
      <EndSessionDialog
        open={confirmEnd}
        pending={stop.isPending}
        onCancel={() => setConfirmEnd(false)}
        onConfirm={endSession}
      />
      {ended && <RoomEndedOverlay spaceId={room.spaceId} />}
    </div>
  );
}

/** Plays everyone else's audio: Daily call objects leave playback to the page. */
function RoomAudio({ tracks }: { tracks: { id: string; track: MediaStreamTrack }[] }) {
  return (
    <>
      {tracks.map((t) => (
        <RemoteAudio key={t.id} track={t.track} />
      ))}
    </>
  );
}

function RemoteAudio({ track }: { track: MediaStreamTrack }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = new MediaStream([track]);
    void el.play().catch(() => undefined);
  }, [track]);
  return <audio ref={ref} autoPlay />;
}

/** The join opens 15 minutes before the start, so the bar fills over that stretch (or since creation, if later). */
const WAIT_WINDOW_MS = 15 * 60_000;

function startsIn(ms: number, startsAt: string): string {
  if (ms >= 60 * 60_000) {
    return `Starts ${new Date(startsAt).toLocaleString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}`;
  }
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, "0");
  return `Starts in ${m}:${sec}`;
}

function WaitingRoom({ room, now }: { room: LiveRoomDetail; now: number }) {
  const start = new Date(room.startsAt).getTime();
  const from = Math.max(new Date(room.createdAt).getTime(), start - WAIT_WINDOW_MS);
  const pct = Math.round(Math.min(100, Math.max(0, ((now - from) / Math.max(start - from, 1)) * 100)));
  const left = Math.max(0, start - now);

  return (
    <div className={SHELL}>
      <RoomHeader room={room} />
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <span className="relative flex size-24 items-center justify-center">
          <span aria-hidden className="absolute inset-0 animate-spin rounded-full border-4 border-white/10 border-t-[#8B6CF6]" />
          <span className="flex size-16 items-center justify-center rounded-full bg-white/10">
            <Radio className="size-7 text-white" aria-hidden />
          </span>
        </span>
        <h2 className="mt-6 text-lg font-medium">Your live room is getting ready</h2>
        <p className="mt-1 max-w-md truncate text-sm text-white/70">{room.title}</p>
        <div
          role="progressbar"
          aria-label="Time until the live room starts"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mt-6 h-2 w-full max-w-sm overflow-hidden rounded-full bg-white/10"
        >
          <div className="h-full rounded-full bg-[#8B6CF6] transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 text-sm font-medium tabular-nums" aria-live="polite">
          {startsIn(left, room.startsAt)}
        </p>
        <p className="mt-1 text-xs text-white/50">You’ll join automatically when it starts. Keep this page open.</p>
      </div>
    </div>
  );
}
