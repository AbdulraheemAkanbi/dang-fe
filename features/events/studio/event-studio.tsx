"use client";

import { Camera, Circle, Expand, Hand, LayoutGrid, Menu, MessageSquare, Mic, MicOff, MonitorUp, MoreVertical, PhoneOff, ScanFace, Settings, Share, Smile, Trash2, Users, Video, VideoOff, Volume2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/layout/logo";
import { createId } from "@/lib/id";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { formatElapsed } from "../components/format";
import { errorMessage } from "@/services/core/api-error";
import { useEndEvent, useEvent, useRestartEvent } from "../hooks/use-events";
import type { DangEvent } from "../types";
import { MeetingPanel, type ChatMessage, type Participant } from "./meeting-panel";
import { EndSessionDialog, GalleryStage, LeaveMenu, NameTag, ShareStage, StreamEnded } from "./meeting-stage";
import { MOCK_PEERS, SEED_CHAT } from "./studio-data";
import { EffectsPanel, IconButton, SettingsDialog, SplitButton, VideoTile, type EffectsState, type NotificationPrefs } from "./studio-ui";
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
  const [name, setName] = useState(event.host.name);
  const [prefs, setPrefs] = useState<NotificationPrefs>({ peerJoined: false, peerLeft: false, newMessage: true, handRaise: true, error: true });

  useEffect(() => {
    if (phase !== "starting") return;
    const id = setTimeout(() => setPhase("live"), 1800);
    return () => clearTimeout(id);
  }, [phase]);

  const restart = useRestartEvent();
  const pushToast = useToastStore((s) => s.push);
  const shared = { media, effects, setEffects, effectsOpen, setEffectsOpen, openSettings: () => setSettingsOpen(true) };

  return (
    <div className={SHELL}>
      {phase === "setup" && (
        <PreJoin event={event} name={name} onName={setName} onGoLive={() => setPhase("starting")} {...shared} />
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
      {phase === "live" && (
        <Meeting
          event={event}
          name={name}
          prefs={prefs}
          onEnded={() => {
            media.stop();
            setEffectsOpen(false);
            setPhase("ended");
          }}
          {...shared}
        />
      )}
      {phase === "ended" && (
        <StreamEnded
          backHref="/events/live"
          restarting={restart.isPending}
          onRestart={() =>
            restart.mutate(event.id, {
              onSuccess: () => {
                media.retry();
                setPhase("starting");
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

function PreJoin({
  event,
  name,
  onName,
  onGoLive,
  ...shared
}: SharedProps & { event: DangEvent; name: string; onName: (n: string) => void; onGoLive: () => void }) {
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
        <form
          className="mt-6 flex w-full gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onGoLive();
          }}
        >
          <label htmlFor="display-name" className="sr-only">
            Your display name
          </label>
          <input
            id="display-name"
            value={name}
            onChange={(e) => onName(e.target.value)}
            maxLength={40}
            className="h-14 min-w-0 flex-1 rounded-lg bg-[#1b1d23] px-5 text-white placeholder:text-white/40"
            placeholder="Your name"
          />
          <button type="submit" disabled={!name.trim()} className="h-14 rounded-full bg-brand-500 px-8 text-lg font-medium hover:bg-brand-600 disabled:opacity-50">
            Go Live
          </button>
        </form>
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

const REACTIONS = ["👏", "🔥", "❤️", "😂", "🙌", "🎉"];

function useFullscreen(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };
  return [on, toggle];
}

interface MeetingProps extends SharedProps {
  event: DangEvent;
  name: string;
  prefs: NotificationPrefs;
  onEnded: () => void;
}

function Meeting({ event, name, prefs, onEnded, ...shared }: MeetingProps) {
  const { media, effects, setEffects, effectsOpen, setEffectsOpen, openSettings } = shared;
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const end = useEndEvent();
  const now = useTicker();
  const [fullscreen, toggleFullscreen] = useFullscreen();
  const [liveSince] = useState(() => Date.now());
  const [recordingSince, setRecordingSince] = useState<number | null>(null);
  const [panel, setPanel] = useState<"chat" | "participants" | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [handUp, setHandUp] = useState(false);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [floating, setFloating] = useState<{ id: string; emoji: string; x: number }[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>(() => SEED_CHAT.map((m) => ({ ...m, id: createId() })));
  const [peers, setPeers] = useState<Participant[]>(() => MOCK_PEERS.map((p, i) => ({ ...p, id: `p${i}` })));
  const onStage = peers.filter((p) => p.role === "on-stage");
  const [layout, setLayout] = useState<"gallery" | "speaker">(onStage.length ? "gallery" : "speaker");

  const me: Participant = { id: "me", name, role: "broadcaster", handRaised: handUp, micOn: media.micOn, camOn: media.camOn, you: true };
  const everyone = [me, ...peers];

  useEffect(() => () => screen?.getTracks().forEach((t) => t.stop()), [screen]);

  const stopShare = () => {
    screen?.getTracks().forEach((t) => t.stop());
    setScreen(null);
  };

  const toggleShare = async () => {
    if (screen) return stopShare();
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true });
      s.getVideoTracks()[0]?.addEventListener("ended", () => setScreen(null));
      setScreen(s);
    } catch {
      if (prefs.error) push({ tone: "error", title: "Screen sharing was cancelled or blocked" });
    }
  };

  const react = (emoji: string) => {
    const id = createId();
    setFloating((f) => [...f, { id, emoji, x: 20 + Math.random() * 60 }]);
    setTimeout(() => setFloating((f) => f.filter((x) => x.id !== id)), 2200);
  };

  const updatePeer = (id: string, patch: Partial<Participant> | null) =>
    setPeers((list) => (patch === null ? list.filter((p) => p.id !== id) : list.map((p) => (p.id === id ? { ...p, ...patch } : p))));

  const onAction = (id: string, action: "stage" | "lower" | "remove" | "viewer") => {
    const who = peers.find((p) => p.id === id);
    if (action === "lower") return updatePeer(id, { handRaised: false });
    updatePeer(id, action === "remove" ? null : action === "stage" ? { role: "on-stage", handRaised: false } : { role: "viewer", micOn: false, camOn: false });
    if (who)
      push({ tone: "info", title: action === "remove" ? `${who.name} was removed` : action === "stage" ? `${who.name} is now on stage` : `${who.name} moved to viewers` });
  };

  const peerMenu = (p: Participant) => [
    { id: "mute", label: p.micOn ? "Mute" : "Ask to unmute", onSelect: () => (p.micOn ? updatePeer(p.id, { micOn: false }) : push({ tone: "info", title: `Asked ${p.name} to unmute` })) },
    { id: "viewer", label: "Remove from stage", onSelect: () => onAction(p.id, "viewer") },
    { id: "remove", label: "Remove participant", tone: "danger" as const, onSelect: () => onAction(p.id, "remove") },
  ];

  const selfMenu = [
    { id: "effects", label: "Virtual background", onSelect: () => { setPanel(null); setEffectsOpen(true); } },
    { id: "settings", label: "Settings", onSelect: openSettings },
  ];

  const endSession = () =>
    end.mutate(event.id, {
      onSuccess: () => {
        stopShare();
        setConfirmEnd(false);
        onEnded();
      },
      onError: () => push({ tone: "error", title: "Couldn't end the session" }),
    });

  const leave = () => {
    stopShare();
    media.stop();
    router.push("/events/live");
  };

  const hostMenu = [
    {
      id: "mute-all",
      label: "Mute All Participants",
      icon: <Volume2 className="size-4" />,
      onSelect: () => {
        setPeers((l) => l.map((p) => ({ ...p, micOn: false })));
        push({ tone: "info", title: "Everyone else is muted" });
      },
    },
    {
      id: "cams-off",
      label: "Disable All Cameras",
      icon: <Camera className="size-4" />,
      onSelect: () => {
        setPeers((l) => l.map((p) => ({ ...p, camOn: false })));
        push({ tone: "info", title: "Cameras disabled for all participants" });
      },
    },
    { id: "clear", label: "Clear Chat", divider: true, icon: <Trash2 className="size-4" />, onSelect: () => setMessages([]) },
    { id: "share", label: screen ? "Stop Sharing" : "Share Screen", icon: <Share className="size-4" />, onSelect: () => void toggleShare() },
    { id: "fullscreen", label: fullscreen ? "Exit Fullscreen" : "Go Fullscreen", icon: <Expand className="size-4" />, onSelect: toggleFullscreen },
    {
      id: "layout",
      label: layout === "gallery" ? "Speaker View" : "Gallery View",
      divider: true,
      icon: <LayoutGrid className="size-4" />,
      onSelect: () => setLayout((l) => (l === "gallery" ? "speaker" : "gallery")),
    },
    { id: "settings", label: "Settings", icon: <Settings className="size-4" />, onSelect: openSettings },
  ];

  const panelEl = panel && (
    <MeetingPanel
      tab={panel}
      onTab={setPanel}
      onClose={() => setPanel(null)}
      participants={everyone}
      onAction={onAction}
      onLowerAll={() => setPeers((l) => l.map((p) => ({ ...p, handRaised: false })))}
      messages={messages}
      onSend={(text, to) => setMessages((m) => [...m, { id: createId(), from: name, to, text, at: Date.now() }])}
    />
  );

  const floatingEmoji = floating.map((f) => (
    <span key={f.id} aria-hidden className="pointer-events-none absolute bottom-10 z-20 animate-[float_2.2s_ease-out_forwards] text-4xl" style={{ left: `${f.x}%` }}>
      {f.emoji}
    </span>
  ));

  let stage: ReactNode;
  if (screen) {
    stage = (
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <ShareStage screen={screen} selfName={name} onStop={stopShare} />
        <div className={cn("flex w-full flex-col gap-4 lg:w-[384px]", !panel && "lg:justify-center")}>
          <VideoTile media={media} effects={effects} className="aspect-video w-full shrink-0">
            <NameTag>{name}</NameTag>
          </VideoTile>
          {panelEl}
        </div>
      </div>
    );
  } else if (layout === "gallery" && onStage.length > 0) {
    stage = (
      <div className="relative flex min-h-0 flex-1 gap-4">
        <GalleryStage peers={onStage} media={media} effects={effects} selfName={name} peerMenu={peerMenu} selfMenu={selfMenu} />
        {panelEl}
        {floatingEmoji}
      </div>
    );
  } else {
    stage = (
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <VideoTile media={media} effects={effects} className="min-h-[320px] flex-1">
          <NameTag>{name} (You)</NameTag>
          {!media.micOn && (
            <span className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full bg-black/60" aria-label="Your microphone is muted">
              <MicOff className="size-3.5" />
            </span>
          )}
          {floatingEmoji}
        </VideoTile>
        {panelEl}
        {effectsOpen && !panel && <EffectsPanel media={media} effects={effects} onChange={setEffects} onClose={() => setEffectsOpen(false)} />}
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col gap-4 p-4 lg:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <Logo size="md" tone="white" className="mr-auto" />
        <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm">
          <span className="size-2 rounded-full bg-danger" />
          <b>LIVE</b> <span className="tabular-nums">{formatElapsed(now - liveSince)}</span>
        </span>
        <button
          type="button"
          aria-pressed={recordingSince !== null}
          onClick={() => {
            setRecordingSince((r) => (r === null ? Date.now() : null));
            push({ tone: "info", title: recordingSince === null ? "Recording started" : "Recording saved" });
          }}
          className={cn("inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium", recordingSince !== null ? "bg-danger/20 text-red-200" : "bg-[#3a3d46]")}
        >
          <Circle className={cn("size-5", recordingSince !== null && "fill-danger text-danger")} aria-hidden />
          {recordingSince !== null ? <span className="tabular-nums">REC {formatElapsed(now - recordingSince)}</span> : "Record"}
        </button>
        <button type="button" onClick={() => setConfirmEnd(true)} className="h-10 rounded-full bg-danger px-4 text-sm font-medium hover:bg-danger/90">
          End Stream
        </button>
      </header>

      {stage}
      {(screen || layout === "gallery") && effectsOpen && (
        <div className="fixed inset-y-4 right-4 z-30 flex">
          <EffectsPanel media={media} effects={effects} onChange={setEffects} onClose={() => setEffectsOpen(false)} />
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-3">
        <div className="flex gap-3">
          <MediaButtons {...shared} />
        </div>
        <div className="flex flex-1 justify-center gap-3">
          <SplitButton
            label={screen ? "Stop sharing" : "Share screen"}
            active={Boolean(screen)}
            icon={<MonitorUp className="size-5" />}
            onClick={toggleShare}
            menu={
              <DropdownMenu
                theme="dark"
                label="Sharing options"
                triggerClassName="flex h-full w-9 items-center justify-center hover:bg-white/10"
                trigger={<MoreVertical className="size-4" />}
                items={[{ id: "share", label: screen ? "Stop sharing" : "Share a window or screen", onSelect: () => void toggleShare() }]}
              />
            }
          />
          <IconButton label={handUp ? "Lower hand" : "Raise hand"} active={handUp} onClick={() => setHandUp((h) => !h)}>
            <Hand className="size-5" />
          </IconButton>
          <DropdownMenu
            theme="dark"
            width={150}
            label="Send a reaction"
            triggerClassName="flex size-11 items-center justify-center rounded-lg border border-white/15 hover:bg-white/10"
            trigger={<Smile className="size-5" />}
            items={REACTIONS.map((e) => ({ id: e, label: e, onSelect: () => react(e) }))}
          />
          <SplitButton
            danger
            label="Leave or end"
            icon={<PhoneOff className="size-5" />}
            onClick={() => setLeaveOpen((o) => !o)}
            menu={
              <button type="button" aria-label="Leave options" onClick={() => setLeaveOpen((o) => !o)} className="flex h-full w-9 items-center justify-center hover:bg-white/10">
                <MoreVertical className="size-4" />
              </button>
            }
          />
        </div>
        <div className="flex gap-3">
          <IconButton label="Chat" active={panel === "chat"} onClick={() => setPanel((p) => (p === "chat" ? null : "chat"))}>
            <MessageSquare className="size-5" />
          </IconButton>
          <IconButton label="Participants" active={panel === "participants"} onClick={() => setPanel((p) => (p === "participants" ? null : "participants"))}>
            <Users className="size-5" /> <span className="text-sm">{everyone.length}</span>
          </IconButton>
          <DropdownMenu
            theme="dark"
            width={284}
            label="Host controls"
            triggerClassName="flex size-11 items-center justify-center rounded-lg border border-white/15 hover:bg-white/10"
            trigger={<Menu className="size-5" />}
            items={hostMenu}
          />
        </div>
      </footer>

      <LeaveMenu
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onLeave={leave}
        onEnd={() => {
          setLeaveOpen(false);
          setConfirmEnd(true);
        }}
      />
      <EndSessionDialog open={confirmEnd} pending={end.isPending} onCancel={() => setConfirmEnd(false)} onConfirm={endSession} />
    </div>
  );
}
