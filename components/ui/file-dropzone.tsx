/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { ImageUp } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

interface FileDropzoneProps {
  value: File | null;
  onChange: (file: File | null) => void;
  accept: readonly string[];
  title: string;
  hint: string;
  error?: string | undefined;
  className?: string;
  existingUrl?: string | undefined;
  /** Overrides the drop area's size/fill (defaults to a 240×168 tile). */
  boxClassName?: string;
  /** "Drop Your Files or Browse" with an inline Browse link instead of the Browse Files button. */
  inlineBrowse?: boolean;
}

export function FileDropzone({
  value,
  onChange,
  accept,
  title,
  hint,
  error,
  className,
  existingUrl,
  boxClassName,
  inlineBrowse,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? existingUrl ?? null;

  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const pick = (file: File | undefined) => onChange(file ?? null);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files[0]);
  };

  return (
    <div className={className}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex h-[168px] w-[240px] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border border-dashed bg-white text-center transition-colors",
          dragging
            ? "border-brand-500 bg-brand-50"
            : error
              ? "border-danger"
              : "border-gray-300",
          boxClassName,
        )}
      >
        {shown ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={shown}
              alt="Cover preview"
              className="absolute inset-0 size-full object-cover"
            />
            <Button
              size="sm"
              variant="outline"
              className="absolute bottom-2 right-2"
              onClick={() =>
                preview ? onChange(null) : inputRef.current?.click()
              }
            >
              {preview ? "Remove" : "Replace"}
            </Button>
          </>
        ) : (
          <>
            <ImageUp className="size-6 text-brand-500" aria-hidden />
            {inlineBrowse ? (
              <p className="text-sm font-medium text-ink">
                {title}{" "}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="text-brand-500 underline underline-offset-2 hover:text-brand-700"
                >
                  Browse
                </button>
              </p>
            ) : (
              <p className="text-xs font-medium text-ink">{title}</p>
            )}
            <p
              className={cn(
                "text-ink-subtle",
                inlineBrowse ? "text-xs" : "text-[10px]",
              )}
            >
              {hint}
            </p>
            {!inlineBrowse && (
              <Button
                size="sm"
                variant="outline"
                className="mt-1 h-6 border-brand-500 px-2.5 text-[10px] text-brand-500"
                onClick={() => inputRef.current?.click()}
              >
                Browse Files
              </Button>
            )}
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-label={title}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
