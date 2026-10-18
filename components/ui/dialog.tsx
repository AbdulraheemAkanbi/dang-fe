"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name for screen readers. */
  label: string;
  /** `right` = side drawer, `center` = modal. */
  placement?: "right" | "center";
  /** `false` blocks Esc and backdrop clicks (e.g. while a request is in flight). */
  dismissible?: boolean;
  /** Extra classes for the dialog box, e.g. a fixed modal size. */
  className?: string;
  children: ReactNode;
}

export function Dialog({
  open,
  onClose,
  label,
  placement = "right",
  dismissible = true,
  className,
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
      onCancel={(e) => {
        if (!dismissible) e.preventDefault();
      }}
      onClose={onClose}
      onClick={(e) => {
        // A click that lands on the <dialog> itself (not its content) is a backdrop click.
        if (dismissible && e.target === ref.current) onClose();
      }}
      className={cn(
        "bg-white p-0 text-ink backdrop:bg-black/40",
        placement === "right"
          ? "m-0 ml-auto h-dvh max-h-none w-full max-w-[600px]"
          : "m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl",
        className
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

interface DialogHeaderProps {
  title: string;
  description?: string;
  onClose: () => void;
}

export function DialogHeader({
  title,
  description,
  onClose,
}: DialogHeaderProps) {
  return (
    <div className="mx-6 flex items-start justify-between gap-4 border-b border-line py-5">
      <div>
        <h2 className="font-heading text-lg font-medium">{title}</h2>
        {description && (
          <p className="mt-1 text-[13px] text-ink-muted">{description}</p>
        )}
      </div>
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
