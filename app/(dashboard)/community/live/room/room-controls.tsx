"use client";

import {
  Hand,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  MoreVertical,
  Smile,
  Sparkles,
  Users,
  Link2,
  DoorOpen,
  Square,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { RoomMenu } from "../components/room-menu";

const btn =
  "inline-flex h-12 items-center justify-center rounded-lg border border-white/15 bg-[#0B0D12] px-3.5 text-white transition hover:bg-white/10 aria-pressed:bg-white/15";

interface RoomControlsProps {
  muted: boolean;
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
        <button type="button" aria-label="Send reaction" className={btn}>
          <Smile className="size-5" />
        </button>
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
