"use client";

import { CircleStop, LogOut, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Dialog } from "@/components/ui/dialog";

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
