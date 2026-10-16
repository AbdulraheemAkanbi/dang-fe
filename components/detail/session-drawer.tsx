"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToastStore } from "@/stores/toast-store";
import { TIER_OPTIONS } from "../../features/learning-hub/data/options";
import { useCreateSession } from "../../features/learning-hub/hooks/use-learning-hub";
import {
  DURATION_OPTIONS,
  SESSION_DEFAULTS,
  START_TIME_OPTIONS,
  TIME_ZONE_OPTIONS,
  sessionSchema,
  toSessionPayload,
  type SessionFormValues,
} from "../../features/learning-hub/schemas/session.schema";

interface Props {
  open: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
}

export function SessionDrawer({ open, onClose, courseId, courseTitle }: Props) {
  const pushToast = useToastStore((s) => s.push);
  const createSession = useCreateSession();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema),
    defaultValues: SESSION_DEFAULTS,
  });
  useEffect(() => {
    if (open) reset(SESSION_DEFAULTS);
  }, [open, reset]);

  const onSubmit = async (values: SessionFormValues) => {
    try {
      await createSession.mutateAsync(toSessionPayload(values, courseId));
      pushToast({
        tone: "success",
        title: "Session scheduled",
        description: `“${values.title}” has been added to the schedule.`,
      });
      onClose();
    } catch {
      pushToast({
        tone: "error",
        title: "Couldn’t schedule session",
        description: "Please try again.",
      });
    }
  };
  const busy = createSession.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label="Schedule live session"
      dismissible={!busy}
    >
      <DialogHeader title="Schedule live session" onClose={onClose} />
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <FormField
            label="Session title"
            required
            error={errors.title?.message}
          >
            {({ invalid, ...aria }) => (
              <Input
                placeholder="Enter session title"
                invalid={invalid}
                {...aria}
                {...register("title")}
              />
            )}
          </FormField>
          <FormField label="Description" error={errors.description?.message}>
            {({ invalid, ...aria }) => (
              <Input
                placeholder="What will this session cover?"
                invalid={invalid}
                {...aria}
                {...register("description")}
              />
            )}
          </FormField>
          <FormField label="Linked course" required>
            {(aria) => (
              <Input
                id={aria.id}
                value={courseTitle}
                readOnly
                className="bg-surface-page"
              />
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Date" required error={errors.date?.message}>
              {({ invalid, ...aria }) => (
                <Input
                  type="date"
                  invalid={invalid}
                  {...aria}
                  {...register("date")}
                />
              )}
            </FormField>
            <FormField
              label="Start time"
              required
              error={errors.startTime?.message}
            >
              {({ invalid, ...aria }) => (
                <Select
                  placeholder="Select time"
                  options={START_TIME_OPTIONS}
                  invalid={invalid}
                  {...aria}
                  {...register("startTime")}
                />
              )}
            </FormField>
            <FormField label="Time zone">
              {(aria) => (
                <Select
                  options={TIME_ZONE_OPTIONS}
                  id={aria.id}
                  {...register("timeZone")}
                />
              )}
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label="Duration"
              required
              error={errors.durationMins?.message}
            >
              {({ invalid, ...aria }) => (
                <Select
                  options={DURATION_OPTIONS}
                  invalid={invalid}
                  {...aria}
                  {...register("durationMins")}
                />
              )}
            </FormField>
            <FormField label="Required tier">
              {(aria) => (
                <Select
                  options={TIER_OPTIONS}
                  id={aria.id}
                  {...register("requiredTier")}
                />
              )}
            </FormField>
            <FormField
              label="Participant limit"
              error={errors.participantLimit?.message}
            >
              {({ invalid, ...aria }) => (
                <Input
                  inputMode="numeric"
                  placeholder="Optional"
                  invalid={invalid}
                  {...aria}
                  {...register("participantLimit")}
                />
              )}
            </FormField>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-6 py-4">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={busy}
            className="px-8"
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Schedule session
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
