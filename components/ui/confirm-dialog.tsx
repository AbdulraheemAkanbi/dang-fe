"use client";

import { Info } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { Dialog } from "./dialog";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  /** Show the leading info icon (the "delete" design omits it). */
  icon?: boolean;
  loading?: boolean;
  /** Keeps the confirm button disabled, e.g. until a typed confirmation matches. */
  confirmDisabled?: boolean;
  /** Extra content between the description and the buttons (e.g. a "type the name" input). */
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  icon = true,
  loading = false,
  confirmDisabled = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const danger = tone === "danger";
  const submit = (event: FormEvent) => {
    event.preventDefault(); // Enter confirms, unless the action is still disabled
    if (!confirmDisabled && !loading) onConfirm();
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={title}
      placement="center"
      dismissible={!loading}
    >
      <form onSubmit={submit} className="p-5">
        {icon && (
          <span
            className={cn(
              "flex size-10 items-center justify-center rounded-lg",
              danger
                ? "bg-danger-soft text-danger"
                : "bg-brand-50 text-brand-500"
            )}
          >
            <Info aria-hidden className="size-5" />
          </span>
        )}
        <h2
          className={cn("font-heading text-base font-medium", icon && "mt-6")}
        >
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-5 text-ink-muted">{description}</p>
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-8 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            variant={danger ? "danger" : "primary"}
            loading={loading}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
