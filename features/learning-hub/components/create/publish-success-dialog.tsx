"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface PublishSuccessDialogProps {
  open: boolean;
  onViewCourse: () => void;
}

export function PublishSuccessDialog({
  open,
  onViewCourse,
}: PublishSuccessDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onViewCourse}
      label="Course published"
      placement="center"
    >
      <div className="px-6 pb-6 pt-8 text-center">
        <span
          aria-hidden
          className="mx-auto flex size-24 items-center justify-center rounded-full bg-gray-100"
        >
          <span className="flex size-[72px] items-center justify-center rounded-full bg-gray-200">
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-500 text-white">
              <Check className="size-6" strokeWidth={2.5} />
            </span>
          </span>
        </span>
        <h2 className="mt-5 font-heading text-lg font-medium">
          Course published successfully
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
          Your course is now published and available to the selected departments
          and learners.
        </p>
        <Button
          variant="outline"
          size="lg"
          className="mt-6 w-full"
          onClick={onViewCourse}
        >
          View Course
        </Button>
      </div>
    </Dialog>
  );
}
