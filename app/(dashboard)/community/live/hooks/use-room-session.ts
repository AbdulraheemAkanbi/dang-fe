"use client";

import Daily, { type DailyCall, type DailyParticipant } from "@daily-co/daily-js";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/services/core/api-error";
import { liveService } from "../api/live.service";
import { formatClock } from "../lib/format-when";
import type {
  ChatAudience,
  LiveRoomDetail,
  ParticipantRole,
  RoomChatMessage,
  RoomParticipant,
} from "../type";

export const ROLE_LABEL = {
  host: "Host",
  speaker: "Speaker",
  listener: "Listener",
} as const;

export type CallState = "joining" | "joined" | "left" | "error";

/** What one chat line looks like on the wire (Daily app message). */
interface ChatPayload {
  kind: "chat";
  id: string;
  text: string;
  audience: ChatAudience;
  authorName: string;
  avatarUrl?: string;
  sentAt: string;
}

const isChat = (d: unknown): d is ChatPayload =>
  typeof d === "object" && d !== null && (d as { kind?: unknown }).kind === "chat" && typeof (d as { text?: unknown }).text === "string";

const toMessage = (d: ChatPayload): RoomChatMessage => ({
  id: d.id,
  authorName: d.authorName,
  avatarUrl: d.avatarUrl,
  text: d.text,
  sentAt: d.sentAt,
  audience: d.audience === "speakers" ? "speakers" : "everyone",
});

/** Room owners host; anyone allowed to send audio speaks; the rest listen. */
function roleOf(p: DailyParticipant): ParticipantRole {
  if (p.owner) return "host";
  const send = p.permissions?.canSend;
  return send === true || (send instanceof Set && send.has("audio")) ? "speaker" : "listener";
}

function userData(p: DailyParticipant): { avatarUrl?: string; handRaised?: boolean } {
  return typeof p.userData === "object" && p.userData !== null ? (p.userData as { avatarUrl?: string; handRaised?: boolean }) : {};
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `m-${Math.random().toString(36).slice(2)}`);

/**
 * The live room on Daily (audio only). Joins with the owner token from
 * `POST /admin/spaces/{spaceId}/live-rooms/{id}/join`, so the admin can mute and remove people.
 * People come from the call; raised hands come from the API (members raise them in the app) and
 * from Daily user data; chat is Daily app messages, so it reaches the people in the room now and
 * has no history for anyone who joins later.
 */
export function useRoomSession(detail: LiveRoomDetail, spaceId: string) {
  const callRef = useRef<DailyCall | null>(null);
  const [state, setState] = useState<CallState>("joining");
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<Record<string, DailyParticipant>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [dismissedHands, setDismissedHands] = useState<ReadonlySet<string>>(new Set());

  const hands = useQuery({
    queryKey: ["community", "live", "hands", spaceId, detail.id],
    queryFn: () => liveService.raisedHands(spaceId, detail.id),
    enabled: state === "joined",
    refetchInterval: 5_000,
    retry: false,
  });

  useEffect(() => {
    let cancelled = false;
    // Two instances can overlap briefly while React re-runs effects in development.
    const call = Daily.createCallObject({ allowMultipleCallInstances: true, videoSource: false, startVideoOff: true, startAudioOff: true });
    callRef.current = call;
    const sync = () => setPeople({ ...call.participants() });

    call
      .on("joined-meeting", () => {
        sync();
        setState("joined");
      })
      .on("participant-joined", sync)
      .on("participant-updated", sync)
      .on("participant-left", sync)
      .on("left-meeting", () => setState("left"))
      .on("error", (e) => {
        setError(e?.errorMsg || "The call stopped unexpectedly.");
        setState("error");
      })
      .on("active-speaker-change", (e) => setActiveId(e?.activeSpeaker.peerId ?? null))
      .on("app-message", (e) => {
        const d: unknown = e?.data;
        if (isChat(d)) setMessages((m) => (m.some((x) => x.id === d.id) ? m : [...m, toMessage(d)]));
      });

    void (async () => {
      try {
        const ticket = await liveService.joinRoom(spaceId, detail.id);
        if (cancelled) return;
        await call.join({ url: ticket.url, token: ticket.token });
      } catch (e) {
        if (cancelled) return;
        setError(errorMessage(e, "Couldn’t join the live room."));
        setState("error");
      }
    })();

    return () => {
      cancelled = true;
      callRef.current = null;
      void call
        .leave()
        .catch(() => undefined)
        .finally(() => void call.destroy());
    };
  }, [spaceId, detail.id]);

  const apiHands = new Set((hands.data ?? []).filter((id) => !dismissedHands.has(id)));

  const participants: RoomParticipant[] = Object.values(people).map((p) => {
    const audioOn = p.tracks.audio.state === "playable";
    const data = userData(p);
    return {
      id: p.session_id,
      name: p.user_name || (p.local ? "You" : "Guest"),
      avatarUrl: data.avatarUrl,
      role: roleOf(p),
      muted: !audioOn,
      speaking: audioOn && p.session_id === activeId,
      handRaised: !dismissedHands.has(p.user_id) && (apiHands.has(p.user_id) || data.handRaised === true),
      isSelf: p.local,
    };
  });

  const self = participants.find((p) => p.isSelf);
  const raised = participants.filter((p) => p.handRaised && !p.isSelf);
  const groups = {
    handRaised: raised,
    host: participants.filter((p) => p.role === "host"),
    speakers: participants.filter((p) => p.role === "speaker"),
    listeners: participants.filter((p) => p.role === "listener"),
  };

  /** Remote audio to play (call objects don't play it themselves). */
  const audioTracks = Object.values(people)
    .filter((p) => !p.local && p.tracks.audio.persistentTrack)
    .map((p) => ({ id: p.session_id, track: p.tracks.audio.persistentTrack as MediaStreamTrack }));

  const userIdOf = (sessionId: string) => people[sessionId]?.user_id ?? sessionId;
  const dismiss = (sessionIds: string[]) =>
    setDismissedHands((s) => new Set([...s, ...sessionIds.map(userIdOf)]));

  return {
    state,
    error,
    participants,
    groups,
    messages,
    self,
    audioTracks,
    toggleMic: () => {
      const call = callRef.current;
      if (call) call.setLocalAudio(!call.localAudio());
    },
    toggleHand: () => {
      const call = callRef.current;
      const me = call?.participants().local;
      if (call && me) void call.setUserData({ ...userData(me), handRaised: !userData(me).handRaised });
    },
    muteUser: (id: string) => callRef.current?.updateParticipant(id, { setAudio: false }),
    /** Members' hands live on the API, which only lets them lower their own, so this hides it here. */
    lowerHand: (id: string) => dismiss([id]),
    lowerAllHands: () => dismiss(raised.map((p) => p.id)),
    muteAllSpeakers: () => {
      const call = callRef.current;
      if (!call) return;
      const updates = Object.fromEntries(
        participants.filter((p) => p.role === "speaker" && !p.isSelf).map((p) => [p.id, { setAudio: false }])
      );
      if (Object.keys(updates).length) call.updateParticipants(updates);
    },
    removeUser: (id: string) => callRef.current?.updateParticipant(id, { eject: true }),
    sendMessage: (text: string, audience: ChatAudience): void => {
      const call = callRef.current;
      const clean = text.trim();
      if (!clean || !call) return;
      const me = call.participants().local;
      const payload: ChatPayload = {
        kind: "chat",
        id: newId(),
        text: clean,
        audience,
        authorName: me?.user_name || "DANG",
        avatarUrl: me ? userData(me).avatarUrl : undefined,
        sentAt: formatClock(),
      };
      const to =
        audience === "everyone"
          ? "*"
          : participants.filter((p) => !p.isSelf && (p.role === "speaker" || p.role === "host")).map((p) => p.id);
      if (to === "*" || to.length > 0) call.sendAppMessage(payload, to);
      // App messages don't echo back to the sender.
      setMessages((m) => [...m, toMessage(payload)]);
    },
  };
}

export type RoomSession = ReturnType<typeof useRoomSession>;
