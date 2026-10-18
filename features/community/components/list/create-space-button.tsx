"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SpaceFormDrawer } from "./space-form-drawer";

/** Page-level action (it sits in the "Spaces" header on both tabs). */
export function CreateSpaceButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="dark"
        size="lg"
        leftIcon={<Plus className="size-4" aria-hidden />}
        onClick={() => setOpen(true)}
      >
        Create Space
      </Button>
      <SpaceFormDrawer
        open={open}
        onClose={() => setOpen(false)}
        onCreated={(space) => router.push(`/community/spaces/${space.id}`)}
      />
    </>
  );
}
