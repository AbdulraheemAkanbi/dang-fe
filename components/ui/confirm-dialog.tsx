"use client";

import { Info } from "lucide-react";
import { Button } from "./button";
import { Dialog } from "./dialog";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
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
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const danger = tone === "danger";
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={title}
      placement="center"
      dismissible={!loading}
    >
      <div className="p-5">
        <span
          className={
            danger
              ? "flex size-10 items-center justify-center rounded-lg bg-danger-soft text-danger"
              : "flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-500"
          }
        >
          <Info aria-hidden className="size-5" />
        </span>
        <h2 className="mt-6 font-heading text-base font-medium">{title}</h2>
        <p className="mt-1.5 text-sm leading-5 text-ink-muted">{description}</p>
        <div className="mt-8 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
