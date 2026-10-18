"use client";

import { Bell, ChevronDown, CircleX, Hand, LogOut, MessageSquare, Mic, ScanFace, Settings, Sparkles, TriangleAlert, UserPlus, Video, Volume2, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import type { DeviceOption, LocalMedia } from "./use-local-media";

export type Effect = "none" | "blur" | "touchup";

export interface EffectsState {
  effect: Effect;
  blur: number;
  background: string | null;
}

export const FALLBACK_IMAGE = "/images/event-speaker.jpg";

/** Camera feed (or a still when the camera is off/unavailable) for the host. */
export function VideoTile({
  media,
  effects,
  className,
  children,
  screen,
  quiet = false,
}: {
  media: LocalMedia;
  effects: EffectsState;
  className?: string;
  children?: ReactNode;
  /** When sharing, the screen replaces the camera on stage. */
  screen?: MediaStream | null;
  /** Hide status labels (e.g. under the "Going live" overlay). */
  quiet?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const source = screen ?? media.stream;
  const showVideo = Boolean(screen) || (media.camOn && media.stream);

  useEffect(() => {
    if (ref.current && ref.current.srcObject !== source) ref.current.srcObject = source;
  }, [source]);

  const filter = effects.effect === "touchup" && !screen ? "brightness(1.06) contrast(1.04) saturate(1.1)" : undefined;

  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-[#1b1d23]", className)}>
      {showVideo ? (
        <video
          ref={ref}
          autoPlay
          playsInline
          muted
          style={{ filter }}
          className={cn("absolute inset-0 size-full", screen ? "object-contain" : "-scale-x-100 object-cover")}
        />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={FALLBACK_IMAGE} alt="" className="absolute inset-0 size-full object-cover opacity-80" />
          <span className={cn("absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white", quiet && "hidden")}>
            {media.error === "denied"
              ? "Camera blocked — allow access in your browser"
              : media.error === "unavailable"
                ? "No camera found"
                : media.camOn
                  ? "Waiting for camera permission…"
                  : "Camera is off"}
          </span>
        </>
      )}
      {(effects.effect === "blur" || effects.background) && !screen && !quiet && (
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white">
          {effects.background ? "Virtual background" : "Background blur"} applies when you go live
        </span>
      )}
      {children}
    </div>
  );
}

const BACKGROUNDS = {
  "For You": [
    { id: "beach", label: "Beach", style: "linear-gradient(180deg,#5bb6e8 0%,#a7e0f2 45%,#f2d9a0 70%,#e9c37d 100%)" },
    { id: "prism", label: "Prism", style: "linear-gradient(135deg,#ff5f6d,#ffc371,#7ef0c5,#5f9dff)" },
    { id: "dusk", label: "Dusk", style: "linear-gradient(160deg,#2b2a6b,#7b5ea7,#d58bb0)" },
  ],
  Defaults: [
    { id: "night", label: "Night sky", style: "radial-gradient(ellipse at 50% 120%,#f59e42 0%,#3a2b55 40%,#0b0d1a 75%)" },
    { id: "canyon", label: "Canyon", style: "linear-gradient(160deg,#5a3b1c,#c47a32,#f0b25a)" },
    { id: "living", label: "Living room", style: "linear-gradient(180deg,#f3f1ec 0%,#e3ddd2 60%,#a68b6d 100%)" },
    { id: "forest", label: "Forest", style: "linear-gradient(180deg,#24331f,#4a5b31,#8a6d47)" },
    { id: "studio", label: "Studio", style: "linear-gradient(180deg,#f7f5f2,#d9d3c8)" },
    { id: "sunset", label: "Sunset", style: "linear-gradient(180deg,#f7a325,#e2551d,#40181a)" },
  ],
} as const;

export function EffectsPanel({
  media,
  effects,
  onChange,
  onClose,
}: {
  media: LocalMedia;
  effects: EffectsState;
  onChange: (e: EffectsState) => void;
  onClose: () => void;
}) {
  const options: { id: Effect; label: string; icon: LucideIcon }[] = [
    { id: "none", label: "No effect", icon: CircleX },
    { id: "blur", label: "Blur", icon: ScanFace },
    { id: "touchup", label: "Touch-up", icon: Sparkles },
  ];
  return (
    <aside aria-label="Virtual background" className="flex w-full flex-col gap-5 self-stretch overflow-y-auto rounded-2xl bg-[#16171c] p-5 text-white lg:max-h-[calc(100dvh-48px)] lg:w-[400px]">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-medium">Virtual Background</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-white/10">
          <X className="size-5" />
        </button>
      </div>
      <VideoTile media={media} effects={effects} className="aspect-video shrink-0" />
      <div>
        <p className="mb-3 text-sm font-medium">Effects</p>
        <div className="grid grid-cols-3 gap-3">
          {options.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={effects.effect === id}
              onClick={() => onChange({ ...effects, effect: id, background: id === "none" ? null : effects.background })}
              className={cn(
                "flex h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-[#24262d] text-xs text-white/70",
                effects.effect === id ? "border-brand-500 text-white" : "border-transparent hover:border-white/20"
              )}
            >
              <Icon className="size-8" strokeWidth={1.4} aria-hidden />
              {label}
            </button>
          ))}
        </div>
        {effects.effect === "blur" && (
          <label className="mt-4 flex items-center gap-3 text-xs text-white/70">
            <span className="sr-only">Blur strength</span>
            <ScanFace className="size-4" aria-hidden />
            <input
              type="range"
              min={1}
              max={10}
              value={effects.blur}
              onChange={(e) => onChange({ ...effects, blur: Number(e.target.value) })}
              className="flex-1 accent-brand-500"
            />
            <ScanFace className="size-5" aria-hidden />
          </label>
        )}
      </div>
      {(Object.keys(BACKGROUNDS) as (keyof typeof BACKGROUNDS)[]).map((group) => (
        <div key={group}>
          <p className="mb-3 text-sm font-medium">{group}</p>
          <div className="grid grid-cols-3 gap-3">
            {BACKGROUNDS[group].map((bg) => (
              <button
                key={bg.id}
                type="button"
                aria-label={bg.label}
                aria-pressed={effects.background === bg.id}
                onClick={() => onChange({ ...effects, background: effects.background === bg.id ? null : bg.id })}
                style={{ background: bg.style }}
                className={cn("h-20 rounded-xl border-2", effects.background === bg.id ? "border-brand-500" : "border-transparent")}
              />
            ))}
          </div>
        </div>
      ))}
    </aside>
  );
}

export interface NotificationPrefs {
  peerJoined: boolean;
  peerLeft: boolean;
  newMessage: boolean;
  handRaise: boolean;
  error: boolean;
}

function DarkSelect({ icon: Icon, label, value, options, onChange }: { icon: LucideIcon; label: string; value: string; options: DeviceOption[]; onChange: (id: string) => void }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-white/80" aria-hidden />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={options.length === 0}
        className="h-12 w-full appearance-none truncate rounded-lg bg-[#2a2c33] pl-12 pr-10 text-sm text-white disabled:opacity-60"
      >
        {options.length === 0 && <option>No devices available</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-white/80" aria-hidden />
    </div>
  );
}

export function SettingsDialog({
  open,
  onClose,
  media,
  prefs,
  onPrefs,
}: {
  open: boolean;
  onClose: () => void;
  media: LocalMedia;
  prefs: NotificationPrefs;
  onPrefs: (p: NotificationPrefs) => void;
}) {
  const [tab, setTab] = useState<"device" | "notifications">("device");
  const rows: { key: keyof NotificationPrefs; label: string; icon: LucideIcon }[] = [
    { key: "peerJoined", label: "Peer Joined", icon: UserPlus },
    { key: "peerLeft", label: "Peer Leave", icon: LogOut },
    { key: "newMessage", label: "New Message", icon: MessageSquare },
    { key: "handRaise", label: "Hand Raise", icon: Hand },
    { key: "error", label: "Error", icon: TriangleAlert },
  ];
  return (
    <Dialog open={open} onClose={onClose} label="Settings" placement="center" className="max-w-[770px] bg-[#1b1d23] text-white backdrop:bg-black/60">
      <div className="flex min-h-[540px] flex-col sm:flex-row">
        <nav aria-label="Settings sections" className="border-white/5 bg-[#16171c] p-6 sm:w-[270px] sm:border-r">
          <h2 className="mb-6 text-2xl">Settings</h2>
          {(
            [
              { id: "device", label: "Device Settings", icon: Settings },
              { id: "notifications", label: "Notifications", icon: Bell },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
              className={cn("mb-2 flex h-14 w-full items-center gap-3 rounded-lg px-4 text-sm", tab === id ? "bg-[#1f2128] font-medium" : "text-white/70 hover:bg-white/5")}
            >
              <Icon className="size-5" aria-hidden /> {label}
            </button>
          ))}
        </nav>
        <div className="flex-1 p-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-5">
            <h3 className="text-xl">{tab === "device" ? "Device Settings" : "Notifications"}</h3>
            <button type="button" aria-label="Close settings" onClick={onClose} className="rounded-md p-1 hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>
          {tab === "device" ? (
            <div className="space-y-6 pt-6">
              <div>
                <p className="mb-2 text-sm text-white/80">Video</p>
                <DarkSelect icon={Video} label="Camera" value={media.cameraId} options={media.cameras} onChange={media.selectCamera} />
              </div>
              <div>
                <p className="mb-2 text-sm text-white/80">Microphone</p>
                <DarkSelect icon={Mic} label="Microphone" value={media.micId} options={media.mics} onChange={media.selectMic} />
                <div className="mt-4 flex items-center gap-3">
                  <Mic className="size-5 text-white/80" aria-hidden />
                  <div role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(media.level * 100)} className="h-2 flex-1 overflow-hidden rounded-full bg-white/30">
                    <div className="h-full rounded-full bg-white transition-[width] duration-100" style={{ width: `${Math.round(media.level * 100)}%` }} />
                  </div>
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm text-white/80">Speakers</p>
                <div className="flex gap-3">
                  <div className="min-w-0 flex-1">
                    <DarkSelect icon={Volume2} label="Speakers" value={media.speakerId} options={media.speakers} onChange={media.selectSpeaker} />
                  </div>
                  <button type="button" onClick={media.testSpeaker} className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#4a4d57] px-5 text-sm font-medium hover:bg-[#575a65]">
                    <Volume2 className="size-5" aria-hidden /> Test
                  </button>
                </div>
              </div>
              {media.error && (
                <p className="flex items-center gap-2 rounded-lg bg-white/5 p-3 text-xs text-white/70">
                  Couldn&apos;t access your camera or microphone.
                  <button type="button" onClick={media.retry} className="font-medium text-white underline">
                    Try again
                  </button>
                </p>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-white/5 pt-3">
              {rows.map(({ key, label, icon: Icon }) => (
                <li key={key}>
                  <label className="flex cursor-pointer items-center gap-3 py-4 text-sm">
                    <Icon className="size-5 text-white/80" aria-hidden />
                    <span className="flex-1">{label}</span>
                    <input type="checkbox" role="switch" className="peer sr-only" checked={prefs[key]} onChange={(e) => onPrefs({ ...prefs, [key]: e.target.checked })} />
                    <span aria-hidden className="relative h-6 w-10 rounded-full bg-[#2a2c33] transition-colors peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-300">
                      <span className={cn("absolute left-1 top-1 size-4 rounded-full transition-transform", prefs[key] ? "translate-x-4 bg-white" : "bg-[#3d4049]")} />
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}

export function SplitButton({
  active,
  danger,
  label,
  icon,
  onClick,
  menu,
}: {
  active?: boolean;
  danger?: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  menu?: ReactNode;
}) {
  return (
    <div className={cn("flex h-11 items-stretch overflow-hidden rounded-lg border", danger ? "border-danger bg-danger" : active ? "border-[#2a2c33] bg-[#2a2c33]" : "border-white/15")}>
      <button type="button" aria-label={label} aria-pressed={active} onClick={onClick} className="flex w-11 items-center justify-center text-white hover:bg-white/10">
        {icon}
      </button>
      {menu && <div className={cn("flex items-center border-l", danger ? "border-white/30" : "border-white/15")}>{menu}</div>}
    </div>
  );
}

export function IconButton({ label, active, onClick, children, className }: { label: string; active?: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn("flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-white", active ? "border-transparent bg-[#3a3d46]" : "border-white/15 hover:bg-white/10", className)}
    >
      {children}
    </button>
  );
}

