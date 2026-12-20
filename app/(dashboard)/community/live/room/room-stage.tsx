"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { RoomReaction, RoomSession } from "../hooks/use-room-session";
import { ParticipantGrid } from "./participant-grid";
import { RoomControls } from "./room-controls";
import { RoomSidePanel, type PanelTab } from "./room-side-panel";

interface RoomStageProps {
  session: RoomSession;
  /** Starts a fresh call after an error. */
  onRetry: () => void;
  backLabel: string;
  onBack: () => void;
  onLeaveQuietly: () => void;
  /** The red button and "End session for all": the page confirms, then ends the room. */
  onEndRequest: () => void;
}

/**
 * The inside of a Daily live room, shared by space live rooms and the event studio: remote audio,
 * floating reactions, the people grid (or a shared screen), the chat / people panel and the controls.
 * The page around it adds its own header and end-session dialog.
 */
export function RoomStage({ session, onRetry, backLabel, onBack, onLeaveQuietly, onEndRequest }: RoomStageProps) {
  const [panel, setPanel] = useState<{ open: boolean; tab: PanelTab }>({ open: true, tab: "chat" });
  const toggle = (tab: PanelTab): void => setPanel((p) => (p.open && p.tab === tab ? { ...p, open: false } : { open: true, tab }));

  return (
    <>
      <RoomAudio tracks={session.audioTracks} />
      {session.notice && (
        <div role="alert" className="mx-4 mt-3 flex items-center gap-3 rounded-lg bg-[#F0605D]/15 px-4 py-2.5 text-sm text-[#FFC7C5]">
          <span className="flex-1">{session.notice}</span>
          <button type="button" onClick={session.clearNotice} className="text-xs font-medium underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <main className="relative flex min-w-0 flex-1 flex-col">
          <FloatingReactions reactions={session.reactions} />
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
                <Button variant="outline" onClick={onBack}>
                  {backLabel}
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
        cameraOn={session.cameraOn}
        sharing={session.sharing}
        onToggleCamera={session.toggleCamera}
        onToggleShare={session.toggleScreenShare}
        onReact={session.sendReaction}
        handRaised={session.self?.handRaised ?? false}
        chatOpen={panel.open && panel.tab === "chat"}
        participantsOpen={panel.open && panel.tab === "participants"}
        participantCount={session.participants.length}
        onToggleMic={session.toggleMic}
        onToggleHand={session.toggleHand}
        onToggleChat={() => toggle("chat")}
        onToggleParticipants={() => toggle("participants")}
        onLeave={onEndRequest}
        onLeaveQuietly={onLeaveQuietly}
        onEnd={onEndRequest}
      />
    </>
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

/** Reactions rise from the bottom left of the room and fade (the `float` animation in globals.css). */
function FloatingReactions({ reactions }: { reactions: RoomReaction[] }) {
  return (
    <div aria-live="polite" className="pointer-events-none absolute bottom-6 left-6 z-10 h-64 w-48">
      {reactions.map((r, i) => (
        <span
          key={r.id}
          className="absolute bottom-0 flex animate-[float_4s_ease-out_forwards] items-center gap-1.5 rounded-full bg-black/50 py-1 pl-1.5 pr-3 text-white"
          style={{ left: `${(i * 37) % 120}px` }}
        >
          <span className="text-2xl leading-none" aria-hidden>
            {r.emoji}
          </span>
          <span className="max-w-24 truncate text-xs">{r.authorName}</span>
          <span className="sr-only">reacted with {r.emoji}</span>
        </span>
      ))}
    </div>
  );
}
