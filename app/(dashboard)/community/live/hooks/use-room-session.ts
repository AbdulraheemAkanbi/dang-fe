"use client";

import Daily, { type DailyCall, type DailyParticipant } from "@daily-co/daily-js";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { errorMessage } from "@/services/core/api-error";
import { formatClock } from "../lib/format-when";
import type {
  ChatAudience,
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

/**
 * One chat line on the wire (a Daily app message), shared with the mobile app:
 * `{ kind: "chat", id, authorName, text }`. We also send `audience`, `avatarUrl` and `sentAt`;
 * those are optional, so messages from the app work without them.
 */
interface ChatPayload {
  kind: "chat";
  id: string;
  text: string;
  authorName: string;
  audience?: ChatAudience;
  avatarUrl?: string;
  sentAt?: string;
}

/** Any `kind: "chat"` app message with some text; the rest of its fields are optional. */
const isChat = (d: unknown): d is { kind: "chat"; text: string } & Partial<ChatPayload> =>
  typeof d === "object" && d !== null && (d as { kind?: unknown }).kind === "chat" && typeof (d as { text?: unknown }).text === "string" && Boolean((d as { text: string }).text.trim());

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** `fallbackName` is the sender's name in the call, for messages that don't carry `authorName`. */
const toMessage = (d: { text: string } & Partial<ChatPayload>, fallbackName?: string): RoomChatMessage => ({
  id: text(d.id) ?? newId(),
  authorName: text(d.authorName) ?? fallbackName ?? "Guest",
  avatarUrl: text(d.avatarUrl),
  text: d.text.trim(),
  sentAt: text(d.sentAt) ?? formatClock(),
  audience: d.audience === "speakers" ? "speakers" : "everyone",
});

/** Emoji everyone can send; anything else that arrives still shows. */
export const REACTIONS = ["👍", "❤️", "😂", "👏", "🔥", "🎉", "😮", "🙏"] as const;
const REACTION_MS = 4_000;

export interface RoomReaction {
  id: string;
  emoji: string;
  authorName: string;
}

/** Adds a reaction to the screen and takes it off again after a few seconds. */
function showReaction(set: (fn: (list: RoomReaction[]) => RoomReaction[]) => void, r: RoomReaction) {
  set((list) => [...list.slice(-19), r]);
  setTimeout(() => set((list) => list.filter((x) => x.id !== r.id)), REACTION_MS);
}

/** `{ kind: "reaction", id, emoji, authorName }`, sent the same way as chat. */
const isReaction = (d: unknown): d is { kind: "reaction"; emoji: string; id?: string; authorName?: string } =>
  typeof d === "object" && d !== null && (d as { kind?: unknown }).kind === "reaction" && typeof (d as { emoji?: unknown }).emoji === "string" && Boolean((d as { emoji: string }).emoji.trim());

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

export interface RoomTicket {
  url: string;
  token?: string;
}

/** A room URL may carry its meeting token as `?t=`; the SDK takes the token separately. */
export function ticketFromUrl(roomUrl: string): RoomTicket {
  const u = new URL(roomUrl);
  const token = u.searchParams.get("t") ?? undefined;
  u.searchParams.delete("t");
  return { url: u.toString(), token };
}

/**
 * A live room on Daily, for space live rooms and the event studio alike. Joins with the room's owner
 * token (space rooms' `/join`, events' `join-token`), so the admin can mute and remove people.
 * Everything matches the mobile app: people come from `call.participants()`; a raised hand is
 * `userData.handRaised`; chat and reactions are app messages (`kind: "chat"` / `kind: "reaction"`),
 * which aren't stored, so anyone who joins later doesn't see earlier ones.
 *
 * `roomKey` identifies the room (a new key starts a new call); `getTicket` fetches its Daily URL and
 * token.
 */
export function useRoomSession(roomKey: string, getTicket: () => Promise<RoomTicket>) {
  const loadTicket = useEffectEvent(getTicket);
  // Who you are in the room: the signed-in admin (the token doesn't always carry a name).
  const admin = useCurrentAdmin().data;
  const myName = admin?.name;
  const myAvatar = admin?.avatarUrl;
  const profile = useEffectEvent(() => ({ name: myName, avatarUrl: myAvatar }));
  const callRef = useRef<DailyCall | null>(null);
  const [state, setState] = useState<CallState>("joining");
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<Record<string, DailyParticipant>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [dismissedHands, setDismissedHands] = useState<ReadonlySet<string>>(new Set());
  /** Reactions on screen now; each leaves after a few seconds. */
  const [reactions, setReactions] = useState<RoomReaction[]>([]);
  /** A camera, mic or screen-share problem that doesn't end the call. */
  const [notice, setNotice] = useState<string | null>(null);


  useEffect(() => {
    let cancelled = false;
    // Two instances can overlap briefly while React re-runs effects in development.
    // Join with mic and camera off; people turn them on from the controls.
    const call = Daily.createCallObject({ allowMultipleCallInstances: true, startVideoOff: true, startAudioOff: true });
    callRef.current = call;
    const sync = () => setPeople({ ...call.participants() });

    call
      .on("joined-meeting", () => {
        sync();
        setState("joined");
      })
      .on("participant-joined", sync)
      .on("participant-updated", (e) => {
        const p = e?.participant;
        if (p) {
          console.info("[live-room] participant-updated", { sessionId: p.session_id, userId: p.user_id, name: p.user_name, local: p.local, userData: p.userData });
          // A hand that went down can be shown again next time it goes up.
          if (!userData(p).handRaised) setDismissedHands((s) => (s.has(p.session_id) ? new Set([...s].filter((id) => id !== p.session_id)) : s));
        }
        sync();
      })
      .on("participant-left", sync)
      .on("left-meeting", () => setState("left"))
      .on("error", (e) => {
        setError(e?.errorMsg || "The call stopped unexpectedly.");
        setState("error");
      })
      .on("camera-error", (e) => setNotice(e?.errorMsg?.errorMsg || "Couldn’t use your camera or microphone. Check the browser’s permission for this site."))
      .on("nonfatal-error", (e) => {
        if (e?.type === "screen-share-error") setNotice("Couldn’t share your screen. Check the browser’s permission for screen sharing.");
      })
      .on("active-speaker-change", (e) => setActiveId(e?.activeSpeaker.peerId ?? null))
      .on("app-message", (e) => {
        const d: unknown = e?.data;
        if (e && isReaction(d)) {
          showReaction(setReactions, {
            id: text(d.id) ?? newId(),
            emoji: d.emoji.trim().slice(0, 8),
            authorName: text(d.authorName) ?? call.participants()[e.fromId]?.user_name ?? "Someone",
          });
          return;
        }
        if (!e || !isChat(d)) return;
        const msg = toMessage(d, call.participants()[e.fromId]?.user_name);
        // Only messages that carry an id can be duplicates.
        setMessages((m) => (d.id && m.some((x) => x.id === d.id) ? m : [...m, msg]));
      });

    void (async () => {
      try {
        const ticket = await loadTicket();
        if (cancelled) return;
        const me = profile();
        await call.join({ url: ticket.url, token: ticket.token, ...(me.name ? { userName: me.name } : {}) });
        console.info("[live-room] joined as", me.name ?? "(no name yet)");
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
  }, [roomKey]);

  // Keep your name and photo in the call in step with the signed-in admin (it may load after joining).
  useEffect(() => {
    const call = callRef.current;
    if (state !== "joined" || !call) return;
    const local = call.participants().local;
    if (!local) return;
    if (myName && local.user_name !== myName) call.setUserName(myName);
    const data = userData(local);
    if (myAvatar && data.avatarUrl !== myAvatar) void call.setUserData({ ...data, avatarUrl: myAvatar });
  }, [state, myName, myAvatar]);


  const participants: RoomParticipant[] = Object.values(people).map((p) => {
    const audioOn = p.tracks.audio.state === "playable";
    const data = userData(p);
    return {
      id: p.session_id,
      name: p.user_name || (p.local ? myName || "You" : "Guest"),
      avatarUrl: data.avatarUrl ?? (p.local ? myAvatar : undefined),
      role: roleOf(p),
      muted: !audioOn,
      speaking: audioOn && p.session_id === activeId,
      handRaised: data.handRaised === true && !dismissedHands.has(p.session_id),
      isSelf: p.local,
      videoTrack: p.tracks.video.state === "playable" ? p.tracks.video.persistentTrack : undefined,
      screenTrack: p.tracks.screenVideo.state === "playable" ? p.tracks.screenVideo.persistentTrack : undefined,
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

  /** Remote audio to play, voices and shared-screen sound (call objects don't play it themselves). */
  const audioTracks = Object.values(people)
    .filter((p) => !p.local)
    .flatMap((p) => [
      ...(p.tracks.audio.persistentTrack ? [{ id: `${p.session_id}-mic`, track: p.tracks.audio.persistentTrack }] : []),
      ...(p.tracks.screenAudio.state === "playable" && p.tracks.screenAudio.persistentTrack
        ? [{ id: `${p.session_id}-screen`, track: p.tracks.screenAudio.persistentTrack }]
        : []),
    ]);
  const me = Object.values(people).find((p) => p.local);
  const cameraOn = me?.tracks.video.state === "playable";
  const sharing = me?.tracks.screenVideo.state === "playable";

  const dismiss = (sessionIds: string[]) => setDismissedHands((s) => new Set([...s, ...sessionIds]));

  return {
    state,
    error,
    participants,
    groups,
    messages,
    self,
    audioTracks,
    reactions,
    sendReaction: (emoji: string) => {
      const call = callRef.current;
      if (!call) return;
      const r: RoomReaction = { id: newId(), emoji, authorName: call.participants().local?.user_name || myName || "DANG" };
      // Same shape as the mobile app: the emoji goes in `emoji`, never in `text`.
      call.sendAppMessage({ kind: "reaction", ...r, sentAt: formatClock(), audience: "everyone" }, "*");
      // App messages don't echo back to the sender.
      showReaction(setReactions, { ...r, authorName: "You" });
    },
    cameraOn,
    sharing,
    notice,
    clearNotice: () => setNotice(null),
    toggleCamera: () => {
      const call = callRef.current;
      if (call) call.setLocalVideo(!call.localVideo());
    },
    toggleScreenShare: () => {
      const call = callRef.current;
      if (!call) return;
      if (sharing) call.stopScreenShare();
      else call.startScreenShare();
    },
    toggleMic: () => {
      const call = callRef.current;
      if (call) call.setLocalAudio(!call.localAudio());
    },
    toggleHand: () => {
      const call = callRef.current;
      const me = call?.participants().local;
      if (!call || !me) return;
      const next = { ...userData(me), handRaised: !userData(me).handRaised };
      call
        .setUserData(next)
        .then((res) => console.info("[live-room] setUserData", res))
        .catch((e: unknown) => console.error("[live-room] setUserData failed", e));
    },
    muteUser: (id: string) => callRef.current?.updateParticipant(id, { setAudio: false }),
    /** Only the person can change their own user data, so the host's "lower" hides it here until it goes down and up again. */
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
        authorName: me?.user_name || myName || "DANG",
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
