"use client";

import { Mic, Pause, Play, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { AudioFile } from "../types";

const MAX_BYTES = 200 * 1024 * 1024;
const ACCEPT = ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac"];
const BARS = 64;

const mmss = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Stable pseudo-waveform from the file name (real peaks need server-side decoding). */
function bars(seed: string): number[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: BARS }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    return 0.25 + ((h >>> 16) % 1000) / 1000 * 0.75 * (0.6 + 0.4 * Math.sin(i / 3));
  });
}

export function AudioField({
  value,
  onChange,
  error,
}: {
  value: AudioFile | undefined;
  onChange: (file: AudioFile | undefined) => void;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [rejection, setRejection] = useState<string | null>(null);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const okType = ACCEPT.includes(file.type) || /\.(mp3|m4a)$/i.test(file.name);
    if (!okType) return setRejection("Use an MP3 or M4A file.");
    if (file.size > MAX_BYTES) return setRejection("Keep audio under 200 MB.");
    setRejection(null);
    const url = URL.createObjectURL(file);
    // Read the duration before handing the file to the form.
    const probe = new Audio();
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      if (value?.url.startsWith("blob:")) URL.revokeObjectURL(value.url);
      setCurrent(0);
      setPlaying(false);
      onChange({ name: file.name, size: file.size, url, durationSec: Number.isFinite(probe.duration) ? probe.duration : 0 });
    };
    probe.onerror = () => setRejection("That file couldn’t be read. Try another export.");
    probe.src = url;
  };

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  };

  const seek = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !value?.durationSec) return;
    el.currentTime = ratio * value.durationSec;
    setCurrent(el.currentTime);
  };

  const message = rejection ?? error;
  const input = (
    <input
      ref={inputRef}
      type="file"
      accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a"
      className="sr-only"
      tabIndex={-1}
      aria-label="Upload audio"
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  if (!value)
    return (
      <div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center hover:bg-surface-page",
            message ? "border-danger" : "border-line"
          )}
        >
          <UploadCloud className="size-6 text-brand-500" aria-hidden />
          <span className="text-sm font-medium text-ink">Drop an audio file, or browse</span>
          <span className="text-xs text-ink-subtle">MP3 or M4A up to 200 MB</span>
        </button>
        {message && <p className="mt-1.5 text-xs text-danger">{message}</p>}
        {input}
      </div>
    );

  const peaks = bars(value.name);
  const progress = value.durationSec ? current / value.durationSec : 0;

  return (
    <div>
      <div className="rounded-xl border border-line">
        <div className="flex items-center gap-4 p-4">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "Pause" : "Play"}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white hover:bg-brand-700"
          >
            {playing ? <Pause className="size-5" aria-hidden /> : <Play className="ml-0.5 size-5 fill-current" aria-hidden />}
          </button>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(value.durationSec)}
            aria-valuenow={Math.round(current)}
            aria-valuetext={`${mmss(current)} of ${mmss(value.durationSec)}`}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seek((e.clientX - r.left) / r.width);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") seek(Math.min(1, progress + 0.05));
              if (e.key === "ArrowLeft") seek(Math.max(0, progress - 0.05));
            }}
            className="flex h-12 min-w-0 flex-1 cursor-pointer items-center gap-[2px]"
          >
            {peaks.map((p, i) => (
              <span
                key={i}
                className={cn("w-[3px] shrink-0 rounded-full", i / BARS < progress ? "bg-brand-500" : "bg-brand-200")}
                style={{ height: `${p * 100}%` }}
              />
            ))}
          </div>
          <span className="shrink-0 font-mono text-sm text-ink">
            {mmss(current)} / {mmss(value.durationSec)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-sm">
          <Mic className="size-4 text-ink-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-ink">{value.name}</span>
          {value.size > 0 && <span className="text-ink-subtle">{(value.size / 1024 / 1024).toFixed(1)} MB</span>}
          <span className="h-4 w-px bg-line" aria-hidden />
          <button type="button" onClick={() => inputRef.current?.click()} className="font-medium text-brand-500 hover:underline">
            Replace
          </button>
          <button
            type="button"
            onClick={() => {
              audioRef.current?.pause();
              if (value.url.startsWith("blob:")) URL.revokeObjectURL(value.url);
              onChange(undefined);
            }}
            className="font-medium text-danger hover:underline"
          >
            Remove
          </button>
        </div>
        <audio
          ref={audioRef}
          src={value.url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
          className="hidden"
        />
      </div>
      {message && <p className="mt-1.5 text-xs text-danger">{message}</p>}
      {input}
    </div>
  );
}
