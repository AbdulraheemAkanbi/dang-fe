"use client";

import Daily, { type DailyCall, type DailyParticipant } from "@daily-co/daily-js";
import { useEffect, useRef, useState, type RefObject } from "react";

export interface RaisedHand {
  sessionId: string;
  name: string;
  isSelf: boolean;
}

const handUp = (p: DailyParticipant) =>
  typeof p.userData === "object" && p.userData !== null && (p.userData as { handRaised?: unknown }).handRaised === true;

/** `roomUrl` may carry the meeting token as `?t=`; the SDK takes it separately. */
function splitToken(roomUrl: string): { url: string; token?: string } {
  const u = new URL(roomUrl);
  const token = u.searchParams.get("t") ?? undefined;
  u.searchParams.delete("t");
  return { url: u.toString(), token };
}

/**
 * Daily's own room page (Prebuilt) inside `container`, driven by the SDK so we can follow raised
 * hands: a raised hand is Daily user data, `setUserData({ handRaised })`, the same as the mobile app.
 */
export function useDailyFrame(container: RefObject<HTMLDivElement | null>, roomUrl: string) {
  const callRef = useRef<DailyCall | null>(null);
  const [people, setPeople] = useState<Record<string, DailyParticipant>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const call = Daily.createFrame(el, {
      allowMultipleCallInstances: true,
      showLeaveButton: false,
      iframeStyle: { width: "100%", height: "100%", border: "0", borderRadius: "12px", background: "#121318" },
    });
    callRef.current = call;
    const sync = () => setPeople({ ...call.participants() });

    call
      .on("joined-meeting", sync)
      .on("participant-joined", sync)
      .on("participant-left", sync)
      .on("participant-updated", (e) => {
        const p = e?.participant;
        if (p) console.info("[event-studio] participant-updated", { sessionId: p.session_id, userId: p.user_id, name: p.user_name, local: p.local, userData: p.userData });
        sync();
      })
      .on("error", (e) => setError(e?.errorMsg || "The live room stopped unexpectedly."));

    const { url, token } = splitToken(roomUrl);
    call.join({ url, token }).catch((e: unknown) => {
      console.error("[event-studio] join failed", e);
      setError("Couldn’t open the live room. Try “Open in a new tab”.");
    });

    return () => {
      callRef.current = null;
      void call
        .leave()
        .catch(() => undefined)
        .finally(() => void call.destroy());
    };
  }, [container, roomUrl]);

  const all = Object.values(people);
  const me = all.find((p) => p.local);
  const hands: RaisedHand[] = all
    .filter(handUp)
    .map((p) => ({ sessionId: p.session_id, name: p.local ? "You" : p.user_name || "Guest", isSelf: p.local }));

  return {
    error,
    hands,
    handRaised: me ? handUp(me) : false,
    toggleHand: () => {
      const call = callRef.current;
      const self = call?.participants().local;
      if (!call || !self) return;
      const current = typeof self.userData === "object" && self.userData !== null ? self.userData : {};
      call
        .setUserData({ ...current, handRaised: !handUp(self) })
        .then((res) => console.info("[event-studio] setUserData", res))
        .catch((e: unknown) => console.error("[event-studio] setUserData failed", e));
    },
  };
}
