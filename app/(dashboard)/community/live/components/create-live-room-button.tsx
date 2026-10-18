"use client";

import { Video } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  CreateLiveRoomDrawer,
  type LiveRoomSpaceContext,
} from "./create-live-room-drawer";

/** Drop-in replacement for the “Create Live Room” LinkButton in the space header. */
export function CreateLiveRoomButton({
  space,
  disabled,
}: {
  space: LiveRoomSpaceContext;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="primary"
        leftIcon={<Video className="size-4" aria-hidden />}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        Create Live Room
      </Button>
      <CreateLiveRoomDrawer
        open={open}
        space={space}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
