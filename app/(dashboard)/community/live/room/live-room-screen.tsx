"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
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

export function LiveRoomScreen({ roomId }: { roomId: string }) {
  const { data, isLoading, isError, refetch } = useLiveRoom(roomId);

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
  return <Stage room={data} />;
}

function Stage({ room }: { room: LiveRoomDetail }) {
  const router = useRouter();
  const session = useRoomSession(room);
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
      p.open && p.tab === tab ? { ...p, open: false } : { open: true, tab }
    );

  return (
    <div className={SHELL}>
      <RoomHeader room={room} />

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <ParticipantGrid participants={session.participants} />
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
          end.mutate(room.id, {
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
