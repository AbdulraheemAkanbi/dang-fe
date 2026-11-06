"use client";

import { ImagePlus, RefreshCw, X } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { validateCover } from "@/app/(dashboard)/community/live/schemas/create-space-schema";

export interface CoverValue {
  url: string;
  fileName: string;
}

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/**
 * Space cover upload used by the create/edit drawer and the About & Settings tab.
 * Keeps a data URL (not an object URL) so the image survives navigation in mock mode.
 */
export function CoverPicker({ value, onChange, className }: { value: CoverValue | null; onChange: (v: CoverValue | null) => void; className?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const problem = validateCover(file);
    setError(problem);
    if (!problem) onChange({ url: await readAsDataUrl(file), fileName: file.name });
  };

  return (
    <div className={className}>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {value ? (
        <div className="flex items-center gap-4">
          <div className="relative h-32 w-56 overflow-hidden rounded-lg border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value.url} alt="Cover preview" className="size-full object-cover" />
            <button
              type="button"
              aria-label="Remove cover image"
              onClick={() => onChange(null)}
              className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
          <div className="min-w-0 space-y-1.5">
            <p className="truncate text-[13px] text-ink-muted">{value.fileName}</p>
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-500 hover:underline">
              <RefreshCw className="size-3.5" aria-hidden /> Change cover
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void pick(e.dataTransfer.files[0]);
          }}
          className={cn("flex h-32 w-56 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-white px-3 text-center hover:border-brand-400")}
        >
          <ImagePlus className="size-6 text-brand-600" aria-hidden />
          <span className="text-xs font-medium text-ink">Upload cover image</span>
          <span className="text-[10px] text-ink-muted">PNG, JPG · Recommended 1280×720</span>
          <span className="mt-1 rounded border border-brand-500 px-2 py-0.5 text-[10px] font-medium text-brand-600">Browse Files</span>
        </button>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
