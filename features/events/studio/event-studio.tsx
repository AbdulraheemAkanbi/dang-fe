"use client";

import { ExternalLink, Hand, Mic, MicOff, MoreVertical, PhoneOff, ScanFace, Settings, Video, VideoOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { formatElapsed } from "../components/format";
import { errorMessage } from "@/services/core/api-error";
import { useEndEvent, useEvent, useJoinEventRoom, useRestartEvent } from "../hooks/use-events";
import type { DangEvent } from "../types";
import { EndSessionDialog, LeaveMenu, StreamEnded } from "./meeting-stage";
import { EffectsPanel, IconButton, SettingsDialog, SplitButton, VideoTile, type EffectsState, type NotificationPrefs } from "./studio-ui";
import { useDailyFrame } from "./use-daily-frame";
import { useLocalMedia, type LocalMedia } from "./use-local-media";

const SHELL = "fixed inset-0 overflow-y-auto bg-black text-white";

type Phase = "setup" | "starting" | "live" | "ended";


export function EventStudio({ eventId }: { eventId: string }) {
  const { data: event, isLoading, isError } = useEvent(eventId);
  if (isLoading)
    return (
      <div className={cn(SHELL, "flex items-center justify-center")} role="status">
        <span className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-brand-500" />
      </div>
    );
  if (isError || !event)
    return (
      <div className={cn(SHELL, "flex flex-col items-center justify-center gap-3")}>
        <p>We couldn&apos;t find this event.</p>
        <Link href="/events" className="text-brand-200 underline">
          Back to Events
        </Link>
      </div>
    );
  return <Studio event={event} />;
}

function Studio({ event }: { event: DangEvent }) {
  const media = useLocalMedia();
  const [phase, setPhase] = useState<Phase>("setup");
  const [effects, setEffects] = useState<EffectsState>({ effect: "none", blur: 4, background: null });
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>({ peerJoined: false, peerLeft: false, newMessage: true, handRaise: true, error: true });
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const restart = useRestartEvent();
  const join = useJoinEventRoom();
  const pushToast = useToastStore((s) => s.push);
  const shared = { media, effects, setEffects, effectsOpen, setEffectsOpen, openSettings: () => setSettingsOpen(true) };

  /** Asks the API for the Daily room, then hands the camera over to it. */
  const goLive = () => {
    setJoinError(null);
    setPhase("starting");
    join.mutate(event.id, {
      onSuccess: ({ url }) => {
        media.stop(); // Daily opens the camera itself
        setEffectsOpen(false);
        setRoomUrl(url);
        setPhase("live");
      },
      onError: (e) => {
        setJoinError(errorMessage(e));
        setPhase("setup");
      },
    });
  };

  return (
    <div className={SHELL}>
      {phase === "setup" && (
        <PreJoin event={event} error={joinError} onGoLive={goLive} {...shared} />
      )}
      {phase === "starting" && (
        <div className="flex min-h-full items-center justify-center p-6">
          <VideoTile media={media} effects={effects} quiet className="aspect-[4/3] w-full max-w-[820px]">
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45" role="status">
              <span className="size-9 animate-spin rounded-full border-[3px] border-white/10 border-t-brand-500" />
              <p className="text-sm font-medium">Going live...</p>
            </div>
          </VideoTile>
        </div>
      )}
      {phase === "live" && roomUrl && <LiveRoom event={event} roomUrl={roomUrl} onEnded={() => setPhase("ended")} />}
      {phase === "ended" && (
        <StreamEnded
          backHref="/events/live"
          restarting={restart.isPending}
          onRestart={() =>
            restart.mutate(event.id, {
              onSuccess: () => {
                media.retry();
                setPhase("setup");
              },
              onError: (e) => pushToast({ tone: "error", title: "Can’t restart", description: errorMessage(e) }),
            })
          }
        />
      )}
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} media={media} prefs={prefs} onPrefs={setPrefs} />
    </div>
  );
}

interface SharedProps {
  media: LocalMedia;
  effects: EffectsState;
  setEffects: (e: EffectsState) => void;
  effectsOpen: boolean;
  setEffectsOpen: (open: boolean) => void;
  openSettings: () => void;
}

function MediaButtons({ media, effectsOpen, setEffectsOpen }: SharedProps) {
  const deviceMenu = (kind: "camera" | "mic") => {
    const list = kind === "camera" ? media.cameras : media.mics;
    return (
      <DropdownMenu
        label={kind === "camera" ? "Choose camera" : "Choose microphone"}
        align="start"
        triggerClassName="flex h-full w-9 items-center justify-center text-white hover:bg-white/10"
        trigger={<MoreVertical className="size-4" />}
        items={
          list.length
            ? list.map((d) => ({ id: d.id, label: d.label, onSelect: () => (kind === "camera" ? media.selectCamera(d.id) : media.selectMic(d.id)) }))
            : [{ id: "none", label: "No devices found", disabled: true, onSelect: () => undefined }]
        }
      />
    );
  };
  return (
    <>
      <SplitButton
        label={media.micOn ? "Mute microphone" : "Unmute microphone"}
        active={!media.micOn}
        icon={media.micOn ? <Mic className="size-5" /> : <MicOff className="size-5" />}
        onClick={media.toggleMic}
        menu={deviceMenu("mic")}
      />
      <SplitButton
        label={media.camOn ? "Turn camera off" : "Turn camera on"}
        active={!media.camOn}
        icon={media.camOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
        onClick={media.toggleCam}
        menu={deviceMenu("camera")}
      />
      <IconButton label="Virtual background" active={effectsOpen} onClick={() => setEffectsOpen(!effectsOpen)}>
        <ScanFace className="size-5" />
      </IconButton>
    </>
  );
}

function PreJoin({ event, error, onGoLive, ...shared }: SharedProps & { event: DangEvent; error: string | null; onGoLive: () => void }) {
  const { media, effects, setEffects, effectsOpen, setEffectsOpen, openSettings } = shared;
  return (
    <div className="flex min-h-full flex-col gap-6 p-4 lg:flex-row lg:p-6">
      <div className="mx-auto flex w-full max-w-[740px] flex-1 flex-col items-center pt-6">
        <Logo size="lg" tone="white" />
        <h1 className="mt-10 text-4xl font-medium">Get Started</h1>
        <p className="mt-3 text-white/80">Setup your audio and video before joining</p>
        <div className="mt-8 flex gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#c9424d] px-4 py-2 text-sm font-medium">
            <span className="size-3 rounded-full bg-white" /> LIVE
          </span>
          <span className="rounded-full bg-[#1b1d23] px-4 py-2 text-sm font-medium">{event.watching ?? event.registrations} others waiting</span>
        </div>
        <VideoTile media={media} effects={effects} className="mt-8 aspect-video w-full" />
        <div className="mt-6 flex w-full items-center gap-3">
          <MediaButtons {...shared} />
          <span className="flex-1" />
          <IconButton label="Settings" onClick={openSettings}>
            <Settings className="size-5" />
          </IconButton>
        </div>
        <p className="mt-6 text-sm text-white/60">This checks your camera and microphone. The live room opens next, with chat, people and screen sharing.</p>
        {error && (
          <p role="alert" className="mt-4 w-full rounded-lg bg-danger/20 px-4 py-3 text-sm text-red-200">
            {error}
          </p>
        )}
        <button type="button" onClick={onGoLive} className="mt-6 h-14 w-full rounded-full bg-brand-500 px-8 text-lg font-medium hover:bg-brand-600">
          Go Live
        </button>
        <Link href="/events/live" className="mt-6 text-sm text-white/50 hover:text-white">
          Back to live sessions
        </Link>
      </div>
      {effectsOpen && <EffectsPanel media={media} effects={effects} onChange={setEffects} onClose={() => setEffectsOpen(false)} />}
    </div>
  );
}

function useTicker(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * The live room is Daily's own call screen (Prebuilt) in a frame: cameras, chat, people, screen
 * sharing, recording and host controls all come from Daily. Our bar keeps the timer and the
 * leave / end choice; ending calls `end-live`, which closes the room for everyone.
 */
function LiveRoom({ event, roomUrl, onEnded }: { event: DangEvent; roomUrl: string; onEnded: () => void }) {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const end = useEndEvent();
  const now = useTicker();
  const [liveSince] = useState(() => Date.now());
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const frameBox = useRef<HTMLDivElement>(null);
  const frame = useDailyFrame(frameBox, roomUrl);
  const [handsOpen, setHandsOpen] = useState(false);

  const endSession = () =>
    end.mutate(event.id, {
      onSuccess: () => {
        setConfirmEnd(false);
        onEnded();
      },
      onError: (e) => push({ tone: "error", title: "Couldn’t end the session", description: errorMessage(e) }),
    });

  return (
    <div className="flex h-full flex-col gap-3 p-3 lg:p-4">
      <header className="flex flex-wrap items-center gap-3">
        <Logo size="md" tone="white" />
        <p className="mr-auto min-w-0 truncate text-sm text-white/70">{event.title}</p>
        <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm">
          <span className="size-2 rounded-full bg-danger" />
          <b>LIVE</b> <span className="tabular-nums">{formatElapsed(now - liveSince)}</span>
        </span>
        <button
          type="button"
          aria-pressed={frame.handRaised}
          onClick={frame.toggleHand}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm",
            frame.handRaised ? "border-[#F5B342] bg-[#F5B342]/15 text-[#F5B342]" : "border-white/15 hover:bg-white/10"
          )}
        >
          <Hand className="size-4" aria-hidden /> {frame.handRaised ? "Lower hand" : "Raise hand"}
        </button>
        <div className="relative">
          <button
            type="button"
            aria-expanded={handsOpen}
            onClick={() => setHandsOpen((o) => !o)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10"
          >
            ✋ <span className="tabular-nums">{frame.hands.length}</span>
            <span className="sr-only">raised hands</span>
          </button>
          {handsOpen && (
            <div className="absolute right-0 top-full z-20 mt-2 w-56 rounded-lg border border-white/15 bg-[#1a1b22] p-2 shadow-lg">
              <p className="px-2 py-1 text-xs text-white/60">Raised hands</p>
              {frame.hands.length === 0 ? (
                <p className="px-2 py-2 text-sm text-white/70">No hands up right now.</p>
              ) : (
                <ul>
                  {frame.hands.map((h) => (
                    <li key={h.sessionId} className="truncate px-2 py-1.5 text-sm">
                      ✋ {h.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <a
          href={roomUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10"
        >
          <ExternalLink className="size-4" aria-hidden /> Open in a new tab
        </a>
        <button type="button" onClick={() => setLeaveOpen((o) => !o)} className="inline-flex h-10 items-center gap-2 rounded-full bg-danger px-4 text-sm font-medium hover:bg-danger/90">
          <PhoneOff className="size-4" aria-hidden /> Leave or end
        </button>
      </header>
      {frame.error && (
        <p role="alert" className="rounded-lg bg-danger/20 px-4 py-2.5 text-sm text-red-200">
          {frame.error}
        </p>
      )}
      {/* Daily's room page is created in here by the SDK (useDailyFrame). */}
      <div ref={frameBox} aria-label={`${event.title} live room`} className="min-h-0 w-full flex-1 overflow-hidden rounded-xl bg-[#121318]" />
      <LeaveMenu
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onLeave={() => router.push("/events/live")}
        onEnd={() => {
          setLeaveOpen(false);
          setConfirmEnd(true);
        }}
      />
      <EndSessionDialog open={confirmEnd} pending={end.isPending} onCancel={() => setConfirmEnd(false)} onConfirm={endSession} />
    </div>
  );
}
