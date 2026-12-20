"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNow } from "@/features/reminders/hooks/use-starting-soon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useEndLiveRoom, useLiveRoom } from "../hooks/use-live";
import { useRoomSession } from "../hooks/use-room-session";
import type { LiveRoomDetail } from "../type";
import { ParticipantGrid } from "./participant-grid";
import { RoomControls } from "./room-controls";
import { RoomEndedOverlay } from "./room-ended-overlay";
import { RoomHeader } from "./room-header";
import { RoomSidePanel, type PanelTab } from "./room-side-panel";

const SHELL = "fixed inset-0 flex flex-col bg-[#130B24] text-white";

export function LiveRoomScreen({ roomId, spaceId }: { roomId: string; spaceId?: string }) {
  const { data, isLoading, isError, refetch } = useLiveRoom(roomId, spaceId);
  const [attempt, setAttempt] = useState(0);
  const now = useNow(1_000);

  if (!spaceId) {
    return (
      <div className={`${SHELL} items-center justify-center gap-3 px-6 text-center`}>
        <p>Open this live room from its space’s Live sessions tab.</p>
        <Link href="/community/spaces" className="text-sm underline">
          Go to Spaces
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className={`${SHELL} items-center justify-center`}
        role="status"
        aria-live="polite"
      >
        <span className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <p className="mt-3 text-sm text-white/60">Joining room…</p>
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

function Stage({ room, spaceId, onRetry }: { room: LiveRoomDetail; spaceId: string; onRetry: () => void }) {
  const router = useRouter();
  const session = useRoomSession(room, spaceId);
  const end = useEndLiveRoom();
  const [panel, setPanel] = useState<{ open: boolean; tab: PanelTab }>({
    open: true,
    tab: "chat",
  });
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ended, setEnded] = useState(room.status === "ended");

  const spaceHref = `/community/spaces/${room.spaceId}/live-sessions`;
  const toggle = (tab: PanelTab): void =>
    setPanel((p) =>
      p.open && p.tab === tab ? { ...p, open: false } : { open: true, tab },
    );

  return (
    <div className={SHELL}>
      <RoomHeader room={room} />

      <RoomAudio tracks={session.audioTracks} />

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          {session.state === "joining" ? (
            <div className="flex flex-1 flex-col items-center justify-center" role="status" aria-live="polite">
              <span className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              <p className="mt-3 text-sm text-white/60">Connecting to the room…</p>
            </div>
          ) : session.state === "error" ? (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <p>{session.error}</p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onRetry}>
                  Try again
                </Button>
                <Button variant="outline" onClick={() => router.push(spaceHref)}>
                  Back to the space
                </Button>
              </div>
            </div>
          ) : (
            <ParticipantGrid participants={session.participants} />
          )}
        </main>
        {panel.open && (
          <RoomSidePanel
            tab={panel.tab}
            session={session}
            onTab={(tab) => setPanel({ open: true, tab })}
            onClose={() => setPanel((p) => ({ ...p, open: false }))}
          />
        )}
      </div>

      <RoomControls
        muted={session.self?.muted ?? true}
        handRaised={session.self?.handRaised ?? false}
        chatOpen={panel.open && panel.tab === "chat"}
        participantsOpen={panel.open && panel.tab === "participants"}
        participantCount={session.participants.length}
        onToggleMic={session.toggleMic}
        onToggleHand={session.toggleHand}
        onToggleChat={() => toggle("chat")}
        onToggleParticipants={() => toggle("participants")}
        // The host leaving ends the session for everyone (per design); "Leave room" in the menu leaves quietly.
        onLeave={() => setConfirmEnd(true)}
        onLeaveQuietly={() => router.push(spaceHref)}
        onEnd={() => setConfirmEnd(true)}
      />

      {ended && <RoomEndedOverlay spaceId={room.spaceId} />}

      <ConfirmDialog
        open={confirmEnd && !ended}
        tone="danger"
        icon
        loading={end.isPending}
        title="End live session?"
        description="Leaving this room will end the live session for all participants. Everyone will be disconnected, and the session cannot be continued."
        confirmLabel="End Session"
        cancelLabel="Cancel"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={() =>
          end.mutate(room, {
            onSuccess: () => {
              setConfirmEnd(false);
              setEnded(true);
            },
          })
        }
      />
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
