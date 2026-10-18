"use client";

import { useCallback, useMemo, useState } from "react";
import { formatClock } from "../lib/format-when";
import type {
  ChatAudience,
  LiveRoomDetail,
  RoomChatMessage,
  RoomParticipant,
} from "../type";

export const ROLE_LABEL = {
  host: "Host",
  speaker: "Speaker",
  listener: "Listener",
} as const;

/**
 * Client-side room state. In mock mode everything lives here. For production, swap the
 * bodies for Daily.co (audio + roster via `useParticipantIds` / `call.updateParticipant`)
 * and Stream.io (chat channel) — the component tree only depends on this hook's shape.
 */
export function useRoomSession(detail: LiveRoomDetail) {
  const [participants, setParticipants] = useState<RoomParticipant[]>(
    detail.participants
  );
  const [messages, setMessages] = useState<RoomChatMessage[]>(detail.messages);

  const patch = useCallback(
    (id: string, change: Partial<RoomParticipant>): void => {
      setParticipants((list) =>
        list.map((p) => (p.id === id ? { ...p, ...change } : p))
      );
    },
    []
  );

  const self = participants.find((p) => p.isSelf);

  const groups = useMemo(() => {
    const raised = participants.filter((p) => p.handRaised && !p.isSelf);
    return {
      handRaised: raised,
      host: participants.filter((p) => p.role === "host"),
      speakers: participants.filter((p) => p.role === "speaker"),
      listeners: participants.filter((p) => p.role === "listener"),
    };
  }, [participants]);

  return {
    participants,
    groups,
    messages,
    self,
    toggleMic: () =>
      self && patch(self.id, { muted: !self.muted, speaking: self.muted }),
    toggleHand: () => self && patch(self.id, { handRaised: !self.handRaised }),
    muteUser: (id: string) => patch(id, { muted: true, speaking: false }),
    lowerHand: (id: string) => patch(id, { handRaised: false }),
    lowerAllHands: () =>
      setParticipants((l) => l.map((p) => ({ ...p, handRaised: false }))),
    muteAllSpeakers: () =>
      setParticipants((l) =>
        l.map((p) =>
          p.role === "speaker" ? { ...p, muted: true, speaking: false } : p
        )
      ),
    removeUser: (id: string) =>
      setParticipants((l) => l.filter((p) => p.id !== id)),
    sendMessage: (text: string, audience: ChatAudience): void => {
      const clean = text.trim();
      if (!clean) return;
      setMessages((m) => [
        ...m,
        {
          id: `m-${Date.now()}`,
          authorName: self?.name ?? "You",
          text: clean,
          sentAt: formatClock(),
          audience,
        },
      ]);
    },
  };
}

export type RoomSession = ReturnType<typeof useRoomSession>;
