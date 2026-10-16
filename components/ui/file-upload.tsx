"use client";

import { FileText, ImageUp, X } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { cn } from "@/lib/cn";
import { formatFileSize } from "@/lib/format";
import { Button } from "./button";

interface FileUploadProps {
  files: readonly File[];
  onChange: (files: File[]) => void;
  accept: string;
  /** Return an error message to reject a file, or null to accept it. */
  validate?: (file: File) => string | null;
  multiple?: boolean;
  title: string;
  hint: string;
  variant?: "primary" | "subtle";
  error?: string | undefined;
}

export function FileUpload({
  files,
  onChange,
  accept,
  validate,
  multiple = false,
  title,
  hint,
  variant = "primary",
  error,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejection, setRejection] = useState<string | null>(null);

  const receive = (incoming: File[]) => {
    const accepted: File[] = [];
    let firstError: string | null = null;
    for (const file of incoming) {
      const problem = validate?.(file) ?? null;
      if (problem) firstError ??= `${file.name}: ${problem}`;
      else accepted.push(file);
    }
    setRejection(firstError);
    if (accepted.length === 0) return;
    onChange(multiple ? [...files, ...accepted] : accepted.slice(0, 1));
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    receive(Array.from(event.dataTransfer.files));
  };

  const message = rejection ?? error;

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed text-center transition-colors",
          variant === "primary"
            ? "min-h-[190px] bg-white"
            : "min-h-[92px] bg-surface-page px-4 py-4",
          dragging
            ? "border-brand-500 bg-brand-50"
            : message
            ? "border-danger"
            : "border-gray-300"
        )}
      >
        <ImageUp
          className={cn(
            "text-brand-500",
            variant === "primary" ? "size-7" : "size-5"
          )}
          aria-hidden
        />
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-ink-subtle">{hint}</p>
        {variant === "primary" ? (
          <Button
            variant="outline"
            size="sm"
            className="mt-2 border-brand-500 px-4 text-brand-500"
            onClick={() => inputRef.current?.click()}
          >
            Browse Files
          </Button>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-xs font-medium text-brand-500 hover:underline"
          >
            Browse files
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          tabIndex={-1}
          aria-label={title}
          onChange={(e) => {
            receive(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>

      {message && <p className="mt-2 text-xs text-danger">{message}</p>}

      {files.length > 0 && (
        <ul className="mt-3 space-y-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm"
            >
              <FileText
                className="size-4 shrink-0 text-ink-subtle"
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-ink-subtle">
                {formatFileSize(file.size)}
              </span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                className="text-ink-subtle hover:text-danger"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
