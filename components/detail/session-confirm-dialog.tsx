"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export type SessionAction = "end" | "cancel" | "delete";

const COPY: Record<
  SessionAction,
  { title: string; description: string; confirmLabel: string }
> = {
  end: {
    title: "End this session?",
    description:
      "Are you sure you want to end this live session? Participants will be disconnected, and no one else will be able to join. This action cannot be undone.",
    confirmLabel: "Yes, End Session",
  },
  delete: {
    title: "Delete this session?",
    description:
      "Are you sure you want to permanently delete this session? This action cannot be undone, and the session will be removed from the course schedule.",
    confirmLabel: "Yes, Delete",
  },
  cancel: {
    title: "Cancel this session?",
    description:
      "Are you sure you want to cancel this scheduled session? Participants will no longer be able to join, and enrolled members will be notified of the cancellation.",
    confirmLabel: "Yes, Cancel",
  },
};

interface Props {
  action: SessionAction | null;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SessionConfirmDialog({
  action,
  loading,
  onConfirm,
  onCancel,
}: Props) {
  const copy = COPY[action ?? "delete"];
  return (
    <ConfirmDialog
      open={action !== null}
      {...copy}
      loading={loading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
