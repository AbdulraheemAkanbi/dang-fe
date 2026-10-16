"use client";

import { Calendar } from "lucide-react";
import { useRef } from "react";

export function DateFilter({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => ref.current?.showPicker()}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm text-ink-muted hover:bg-surface-page"
      >
        {value || label}
        <Calendar aria-hidden className="size-4" />
      </button>
      {value && (
        <button
          type="button"
          aria-label={`Clear ${label}`}
          onClick={() => onChange("")}
          className="absolute -right-2 -top-2 flex size-4 items-center justify-center rounded-full bg-ink text-[10px] leading-none text-white"
        >
          ×
        </button>
      )}
      <input
        ref={ref}
        type="date"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        className="pointer-events-none absolute inset-0 opacity-0"
      />
    </div>
  );
}
