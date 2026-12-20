"use client";

import {
  Hand,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MonitorX,
  MoreVertical,
  Smile,
  Video,
  VideoOff,
  Sparkles,
  Users,
  Link2,
  DoorOpen,
  Square,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { RoomMenu } from "../components/room-menu";
import { REACTIONS } from "../hooks/use-room-session";

const btn =
  "inline-flex h-12 items-center justify-center rounded-lg border border-white/15 bg-[#0B0D12] px-3.5 text-white transition hover:bg-white/10 aria-pressed:bg-white/15";

interface RoomControlsProps {
  muted: boolean;
  cameraOn: boolean;
  sharing: boolean;
  onToggleCamera: () => void;
  onToggleShare: () => void;
  onReact: (emoji: string) => void;
  handRaised: boolean;
  chatOpen: boolean;
  participantsOpen: boolean;
  participantCount: number;
  onToggleMic: () => void;
  onToggleHand: () => void;
  onToggleChat: () => void;
  onToggleParticipants: () => void;
  /** Red button — for the host this ends the session (confirm first). */
  onLeave: () => void;
  onLeaveQuietly: () => void;
  onEnd: () => void;
}

export function RoomControls(p: RoomControlsProps) {
  return (
    <footer className="flex items-center justify-between gap-2 bg-black px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex overflow-hidden rounded-lg bg-white/15">
          <button
            type="button"
            aria-pressed={!p.muted}
            aria-label={p.muted ? "Unmute microphone" : "Mute microphone"}
            onClick={p.onToggleMic}
            className="flex h-12 items-center px-3.5 text-white hover:bg-white/10"
          >
            {p.muted ? (
              <MicOff className="size-5" />
            ) : (
              <Mic className="size-5 text-[#3DDC84]" />
            )}
          </button>
          <RoomMenu
            theme="dark"
            placement="top"
            align="start"
            label="Audio options"
            triggerClassName="flex h-12 items-center border-l border-white/10 px-2.5 text-white hover:bg-white/10"
            items={[
              {
                id: "toggle",
                label: p.muted ? "Unmute" : "Mute",
                icon: p.muted ? Mic : MicOff,
                onSelect: p.onToggleMic,
              },
            ]}
          >
            <MoreVertical className="size-4" aria-hidden />
          </RoomMenu>
        </div>
        <button
          type="button"
          aria-pressed={p.cameraOn}
          aria-label={p.cameraOn ? "Turn camera off" : "Turn camera on"}
          onClick={p.onToggleCamera}
          className={btn}
        >
          {p.cameraOn ? <Video className="size-5 text-[#3DDC84]" /> : <VideoOff className="size-5" />}
        </button>
        <button
          type="button"
          aria-pressed={p.sharing}
          aria-label={p.sharing ? "Stop sharing your screen" : "Share your screen"}
          onClick={p.onToggleShare}
          className={btn}
        >
          {p.sharing ? <MonitorX className="size-5 text-[#F0605D]" /> : <MonitorUp className="size-5" />}
        </button>
        <button
          type="button"
          aria-label="Background effects"
          disabled
          title="Coming soon"
          className={cn(btn, "opacity-60")}
        >
          <Sparkles className="size-5" />
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={p.handRaised ? "Lower hand" : "Raise hand"}
          aria-pressed={p.handRaised}
          onClick={p.onToggleHand}
          className={btn}
        >
          <Hand className="size-5" />
        </button>
        <ReactionPicker onReact={p.onReact} />
        <div className="flex overflow-hidden rounded-lg bg-[#D92D27]">
          <button
            type="button"
            aria-label="Leave room"
            onClick={p.onLeave}
            className="flex h-12 items-center px-3.5 text-white hover:bg-black/10"
          >
            <LogOut className="size-5" />
          </button>
          <RoomMenu
            theme="dark"
            placement="top"
            align="end"
            label="Leave options"
            triggerClassName="flex h-12 items-center border-l border-black/20 px-2.5 text-white hover:bg-black/10"
            items={[
              {
                id: "leave",
                label: "Leave room",
                icon: DoorOpen,
                onSelect: p.onLeaveQuietly,
              },
              {
                id: "end",
                label: "End session for all",
                icon: Square,
                tone: "danger",
                onSelect: p.onEnd,
              },
            ]}
          >
            <MoreVertical className="size-4" aria-hidden />
          </RoomMenu>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Toggle chat"
          aria-pressed={p.chatOpen}
          onClick={p.onToggleChat}
          className={btn}
        >
          <MessageSquare className="size-5" />
        </button>
        <button
          type="button"
          aria-label="Toggle participants"
          aria-pressed={p.participantsOpen}
          onClick={p.onToggleParticipants}
          className={cn(btn, "gap-2.5 px-4")}
        >
          <Users className="size-5" />
          <span className="text-base">{p.participantCount}</span>
        </button>
        <RoomMenu
          theme="dark"
          placement="top"
          align="end"
          label="More options"
          triggerClassName={btn}
          items={[
            {
              id: "copy",
              label: "Copy room link",
              icon: Link2,
              onSelect: () =>
                void navigator.clipboard?.writeText(window.location.href),
            },
          ]}
        >
          <Menu className="size-5" aria-hidden />
        </RoomMenu>
      </div>
    </footer>
  );
}

/** Smile button with a row of emoji above it; picking one sends it to the room. */
function ReactionPicker({ onReact }: { onReact: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Send reaction"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className={btn}
      >
        <Smile className="size-5" />
      </button>
      {open && (
        <div
          role="group"
          aria-label="Reactions"
          className="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 gap-1 rounded-full border border-white/15 bg-[#0B0D12] p-1.5 shadow-lg"
        >
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`React with ${emoji}`}
              onClick={() => onReact(emoji)}
              className="flex size-10 items-center justify-center rounded-full text-xl transition hover:scale-110 hover:bg-white/10"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
