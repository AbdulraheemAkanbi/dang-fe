"use client";

import { ChevronLeft, ChevronRight, CircleStop, Hand, LogOut, Maximize2, MicOff, MonitorUp, MoreVertical, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import type { Participant } from "./meeting-panel";
import { initials, tileColour } from "./studio-data";
import { VideoTile, type EffectsState } from "./studio-ui";
import type { LocalMedia } from "./use-local-media";

const PAGE_SIZE = 8;

export function NameTag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("absolute bottom-3 left-3 rounded-md bg-black/60 px-2 py-1 text-xs text-white", className)}>{children}</span>;
}

function MutedBadge({ className }: { className?: string }) {
  return (
    <span aria-label="Muted" className={cn("absolute right-3 top-3 flex size-7 items-center justify-center rounded-full bg-black/60 text-white", className)}>
      <MicOff className="size-3.5" />
    </span>
  );
}

/** A remote peer. In mock mode the camera feed is a still photo. */
function RemoteTile({ peer, speaking, menu }: { peer: Participant; speaking: boolean; menu: DropdownMenuItem[] }) {
  return (
    <div
      className="group relative aspect-square overflow-hidden rounded-2xl bg-[#121318] sm:aspect-auto sm:min-h-0"
      aria-label={`${peer.name}${speaking ? ", speaking" : ""}${peer.micOn ? "" : ", muted"}`}
    >
      {peer.camOn && peer.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={peer.avatarUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className={cn("absolute left-1/2 top-1/2 flex size-24 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-3xl font-semibold text-white", tileColour(peer.name))}>
          {initials(peer.name)}
        </span>
      )}
      {!peer.micOn && <MutedBadge />}
      {peer.handRaised && (
        <span aria-label="Hand raised" className="absolute left-3 top-3 flex size-7 items-center justify-center rounded-full bg-amber-400 text-black">
          <Hand className="size-3.5" />
        </span>
      )}
      <NameTag>{peer.name}</NameTag>
      {speaking && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl border-4 border-brand-500" />}
      <div className="absolute bottom-2 right-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <DropdownMenu
          theme="dark"
          label={`Actions for ${peer.name}`}
          triggerClassName="flex size-7 items-center justify-center rounded-md bg-black/60 text-white"
          trigger={<MoreVertical className="size-4" />}
          items={menu}
        />
      </div>
    </div>
  );
}

/** Rotates the "active speaker" highlight among unmuted peers, standing in for audio-level events. */
function useActiveSpeaker(peers: Participant[]): string | null {
  const candidates = useMemo(() => peers.filter((p) => p.micOn).map((p) => p.id), [peers]);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (candidates.length < 2) return;
    const id = setInterval(() => setIndex((i) => i + 1), 4000);
    return () => clearInterval(id);
  }, [candidates.length]);
  return candidates.length ? candidates[index % candidates.length]! : null;
}

interface GalleryProps {
  peers: Participant[];
  media: LocalMedia;
  effects: EffectsState;
  selfName: string;
  peerMenu: (p: Participant) => DropdownMenuItem[];
  selfMenu: DropdownMenuItem[];
}

export function GalleryStage({ peers, media, effects, selfName, peerMenu, selfMenu }: GalleryProps) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(peers.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = peers.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const speaker = useActiveSpeaker(peers);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="relative min-h-[420px] flex-1">
        <div className="grid h-full grid-cols-2 gap-4 sm:grid-cols-3 sm:grid-rows-3 xl:grid-cols-4 xl:grid-rows-2">
          {visible.map((p) => (
            <RemoteTile key={p.id} peer={p} speaking={p.id === speaker} menu={peerMenu(p)} />
          ))}
        </div>
        <VideoTile media={media} effects={effects} quiet className="absolute -bottom-3 right-6 z-10 aspect-video w-[min(300px,40%)] shadow-2xl ring-1 ring-white/10">
          <NameTag className="bottom-2 left-2">{selfName}</NameTag>
          {!media.micOn && <MutedBadge className="right-2 top-2" />}
          <div className="absolute bottom-2 right-2">
            <DropdownMenu
              theme="dark"
              label="Your tile options"
              triggerClassName="flex size-7 items-center justify-center rounded-md bg-black/60 text-white"
              trigger={<MoreVertical className="size-4" />}
              items={selfMenu}
            />
          </div>
        </VideoTile>
      </div>
      {pages > 1 && (
        <nav aria-label="Gallery pages" className="flex items-center justify-center gap-3 text-white">
          <button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded p-1 hover:bg-white/10 disabled:opacity-30">
            <ChevronLeft className="size-4" />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Page ${i + 1}`}
              aria-current={i === current ? "page" : undefined}
              onClick={() => setPage(i)}
              className={cn("size-2 rounded-full", i === current ? "bg-white" : "bg-white/40")}
            />
          ))}
          <button type="button" aria-label="Next page" disabled={current === pages - 1} onClick={() => setPage(current + 1)} className="rounded p-1 hover:bg-white/10 disabled:opacity-30">
            <ChevronRight className="size-4" />
          </button>
        </nav>
      )}
    </div>
  );
}

/** What the presenter sees while sharing: a placeholder (avoids a hall-of-mirrors) or an optional preview. */
export function ShareStage({ screen, selfName, onStop }: { screen: MediaStream; selfName: string; onStop: () => void }) {
  const [preview, setPreview] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (preview && videoRef.current) videoRef.current.srcObject = screen;
  }, [preview, screen]);

  return (
    <div ref={boxRef} className="relative flex min-h-[420px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#121318]">
      {preview ? (
        <>
          <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 size-full object-contain" />
          <button
            type="button"
            aria-label="Full screen"
            onClick={() => void boxRef.current?.requestFullscreen?.()}
            className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-black/80"
          >
            <Maximize2 className="size-5" />
          </button>
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-md bg-black/70 px-3 py-1.5 text-sm text-white">
            <MonitorUp className="size-4" aria-hidden /> {selfName} is sharing their screen
            <button type="button" onClick={() => setPreview(false)} className="ml-2 text-xs text-white/60 underline hover:text-white">
              Hide preview
            </button>
          </span>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 text-center text-white">
          <MonitorUp className="size-14" strokeWidth={1.4} aria-hidden />
          <p className="text-xl font-medium">{selfName} is sharing their screen</p>
          <button type="button" onClick={onStop} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#c9575e] px-4 text-sm font-medium hover:bg-[#d4636a]">
            <CircleStop className="size-4" aria-hidden /> Stop Screenshare
          </button>
          <button type="button" onClick={() => setPreview(true)} className="text-xs text-white/50 underline hover:text-white">
            Show preview
          </button>
        </div>
      )}
    </div>
  );
}

/** "Leave Stream" / "End Session" choice shown above the red leave button. */
export function LeaveMenu({ open, onClose, onLeave, onEnd }: { open: boolean; onClose: () => void; onLeave: () => void; onEnd: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Leave options"
      className="fixed bottom-28 left-1/2 z-50 w-[min(570px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-white/10 bg-[#121318] text-white shadow-2xl"
    >
      <button type="button" role="menuitem" onClick={onLeave} className="flex w-full gap-4 px-7 py-6 text-left hover:bg-white/5 focus:bg-white/5">
        <LogOut className="mt-1 size-5 shrink-0 rotate-180" aria-hidden />
        <span>
          <span className="block text-xl font-medium">Leave Stream</span>
          <span className="mt-1 block text-white/70">Others will continue after you leave. You can join the stream again.</span>
        </span>
      </button>
      <button type="button" role="menuitem" onClick={onEnd} className="flex w-full gap-4 bg-[#2a0306] px-7 py-6 text-left hover:bg-[#3a0509] focus:bg-[#3a0509]">
        <CircleStop className="mt-1 size-5 shrink-0" aria-hidden />
        <span>
          <span className="block text-xl font-medium">End Session</span>
          <span className="mt-1 block text-red-300/90">The session and stream will end for everyone. You can&apos;t undo this action.</span>
        </span>
      </button>
    </div>
  );
}

export function EndSessionDialog({ open, pending, onCancel, onConfirm }: { open: boolean; pending: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Dialog open={open} onClose={onCancel} label="End session" placement="center" dismissible={!pending} className="max-w-[430px] bg-[#121318] text-white backdrop:bg-black/50">
      <div className="p-7">
        <h2 className="flex items-center gap-2 text-xl font-medium text-[#ff3b3b]">
          <TriangleAlert className="size-5" aria-hidden /> End Session
        </h2>
        <p className="mt-3 text-sm leading-6 text-white/80">
          The session will end for everyone and all the activities, including the stream will stop. You can&apos;t undo this action.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-4">
          <button type="button" onClick={onCancel} disabled={pending} className="h-12 rounded-full border border-white/40 text-white/80 hover:bg-white/5 disabled:opacity-50">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} disabled={pending} className="h-12 rounded-full bg-[#e01e1e] font-medium hover:bg-[#f02a2a] disabled:opacity-60">
            {pending ? "Ending…" : "End Session"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export function StreamEnded({ onRestart, restarting, backHref }: { onRestart: () => void; restarting: boolean; backHref: string }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <span aria-hidden className="text-7xl">
        👋
      </span>
      <h1 className="mt-4 text-4xl font-medium">Stream ended</h1>
      <p className="text-white/80">Have a nice day!</p>
      <div className="mt-8 flex items-center gap-5">
        <span className="text-white/80">Ended by mistake?</span>
        <button
          type="button"
          onClick={onRestart}
          disabled={restarting}
          className="inline-flex h-14 items-center gap-2 rounded-full bg-brand-500 px-6 text-lg font-medium hover:bg-brand-600 disabled:opacity-60"
        >
          <LogOut className="size-5" aria-hidden /> {restarting ? "Restarting…" : "Restart"}
        </button>
      </div>
      <Link href={backHref} className="mt-6 text-sm text-white/50 hover:text-white">
        Back to Events
      </Link>
    </div>
  );
}
