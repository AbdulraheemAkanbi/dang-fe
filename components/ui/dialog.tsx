"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  label: string;
  placement?: "right" | "center";
  children: ReactNode;
}

export function Dialog({
  open,
  onClose,
  label,
  placement = "right",
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // backdrop click
      }}
      className={cn(
        "bg-white p-0 text-ink backdrop:bg-black/40",
        placement === "right"
          ? "m-0 ml-auto h-dvh max-h-none w-full max-w-[600px]"
          : "m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl"
      )}
    >
      {open && (
        <div className={cn("flex flex-col", placement === "right" && "h-full")}>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function DialogHeader({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="mx-6 flex items-center justify-between border-b border-line py-5">
      <h2 className="font-heading text-lg font-medium">{title}</h2>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="text-ink hover:text-ink-muted"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}
