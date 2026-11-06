"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { cn } from "@/lib/cn";

/** Confirmation/decision dialog: icon tile, title, copy, optional fields, Cancel + confirm. */

export function DecisionDialog({
  open,
  icon,
  tile,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "dark",
  confirmDisabled,
  loading,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  icon: ReactNode;
  /** Tile colours, e.g. "bg-success-soft text-success". */
  tile: string;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: "dark" | "danger" | "primary";
  confirmDisabled?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} label={title} placement="center" dismissible={!loading} className="w-full max-w-[480px]">
      <form
        className="relative p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirmDisabled && !loading) onConfirm();
        }}
      >
        <button type="button" onClick={onCancel} aria-label="Close" className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5">
          <X className="size-4" aria-hidden />
        </button>
        <span className={cn("flex size-12 items-center justify-center rounded-xl", tile)}>{icon}</span>
        <h2 className="mt-4 font-heading text-xl font-medium">{title}</h2>
        <div className="mt-1.5 text-sm leading-6 text-ink-muted">{description}</div>
        {children && <div className="mt-4 space-y-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant={confirmVariant} size="lg" loading={loading} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
      {children}
    </label>
  );
}
