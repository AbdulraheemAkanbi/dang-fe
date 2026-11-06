/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useToastStore } from "@/stores/toast-store";
import { useDeleteSpace, useUpdateSpace } from "../../hooks/use-community";
import type { Space } from "../../type";

interface SpaceDangerDialogsProps {
  space: Space;
  archiveOpen: boolean;
  deleteOpen: boolean;
  onArchiveClose: () => void;
  onDeleteClose: () => void;
  restoreOpen?: boolean;
  onRestoreClose?: () => void;
}

export function SpaceDangerDialogs({
  space,
  archiveOpen,
  deleteOpen,
  onArchiveClose,
  onDeleteClose,
  restoreOpen = false,
  onRestoreClose = () => {},
}: SpaceDangerDialogsProps) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const update = useUpdateSpace(space.id);
  const del = useDeleteSpace(space.id);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (!deleteOpen) setTyped("");
  }, [deleteOpen]);

  return (
    <>
      <ConfirmDialog
        open={archiveOpen}
        tone="primary"
        title="Archive this space?"
        description={`${space.name} will be removed from active discovery. Content and members are kept, and you can restore the space later.`}
        confirmLabel="Archive Space"
        loading={update.isPending}
        onCancel={onArchiveClose}
        onConfirm={() =>
          update.mutate(
            { isActive: false },
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Space archived" });
                onArchiveClose();
              },
              onError: () =>
                toast({
                  tone: "error",
                  title: "Couldn’t archive the space",
                  description: "Please try again.",
                }),
            }
          )
        }
      />

      <ConfirmDialog
        open={restoreOpen}
        tone="primary"
        title="Restore this space?"
        description={`${space.name} becomes visible in discovery again. Members can post and join live sessions as before.`}
        confirmLabel="Restore Space"
        loading={update.isPending}
        onCancel={onRestoreClose}
        onConfirm={() =>
          update.mutate(
            { isActive: true },
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Space restored", description: space.name });
                onRestoreClose();
              },
              onError: () => toast({ tone: "error", title: "Couldn’t restore the space", description: "Please try again." }),
            }
          )
        }
      />

      <ConfirmDialog
        open={deleteOpen}
        icon={false}
        title="Delete this space?"
        description={`This starts a permanent deletion of ${space.name}. This action cannot be undone.`}
        confirmLabel="Delete Space"
        confirmDisabled={typed.trim() !== space.name}
        loading={del.isPending}
        onCancel={onDeleteClose}
        onConfirm={() =>
          del.mutate(undefined, {
            onSuccess: () => {
              toast({ tone: "success", title: "Space deleted" });
              router.replace("/community/spaces/list");
            },
            onError: () =>
              toast({
                tone: "error",
                title: "Couldn’t delete the space",
                description: "Please try again.",
              }),
          })
        }
      >
        <FormField label={`Type “${space.name}” to confirm`}>
          {(c) => (
            <Input
              {...c}
              autoComplete="off"
              placeholder={space.name}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          )}
        </FormField>
      </ConfirmDialog>
    </>
  );
}
