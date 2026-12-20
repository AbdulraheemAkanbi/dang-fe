"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Mic,
  Plus,
  Video,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { useCreateLiveRoom } from "../hooks/use-live";
import {
  liveRoomSchema,
  TIME_SLOTS,
  todayYmd,
  toScheduledAt,
  type LiveRoomFormValues,
} from "../schemas/live-room-schema";
import type { Person, StartMode } from "../type";
import { PersonAvatar } from "./person-avatar";
import { SelectSpeakersDialog } from "./select-speakers-dialog";

export interface LiveRoomSpaceContext {
  id: string;
  name: string;
  category: string;
}

interface CreateLiveRoomDrawerProps {
  open: boolean;
  space: LiveRoomSpaceContext;
  onClose: () => void;
}

const fieldClass =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

/** Grey-filled control used for the schedule date/time pickers. */
const softField =
  "h-11 w-full rounded-lg border border-line bg-surface-page px-3 text-sm text-ink-muted outline-none focus:border-brand-500 focus:bg-white";

const OPTIONS: {
  value: StartMode;
  title: string;
  hint: string;
  icon: ReactNode;
}[] = [
  {
    value: "now",
    title: "Start Now",
    hint: "Go live immediately",
    icon: <Video className="size-4" />,
  },
  {
    value: "later",
    title: "Schedule for later",
    hint: "Choose date and time",
    icon: <CalendarDays className="size-4" />,
  },
];

const DEFAULTS: LiveRoomFormValues = {
  title: "",
  mode: "now",
  date: todayYmd(),
  time: "19:00",
  speakerIds: [],
};

export function CreateLiveRoomDrawer(props: CreateLiveRoomDrawerProps) {
  // Remount on each open → fresh form, no stale values after a successful submit.
  return props.open ? <DrawerBody {...props} /> : null;
}

function DrawerBody({ open, space, onClose }: CreateLiveRoomDrawerProps) {
  const router = useRouter();
  const create = useCreateLiveRoom();
  const [speakers, setSpeakers] = useState<Person[]>([]);
  const [picking, setPicking] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,

    formState: { errors },
  } = useForm<LiveRoomFormValues>({
    resolver: zodResolver(liveRoomSchema),
    defaultValues: DEFAULTS,
  });
  const mode = useWatch({ control, name: "mode" });

  const commitSpeakers = (people: Person[]): void => {
    setSpeakers(people);
    setValue(
      "speakerIds",
      people.map((p) => p.id),
    );
    setPicking(false);
  };

  const submit = handleSubmit((v) => {
    setServerError(null);
    create.mutate(
      {
        spaceId: space.id,
        spaceName: space.name,
        spaceCategory: space.category,
        title: v.title,
        mode: v.mode,
        scheduledAt: toScheduledAt(v),
        speakerIds: v.speakerIds,
      },
      {
        onSuccess: (room) => {
          onClose();
          // "Go Live Now" rooms start a minute after creation: open the room, which waits for the start.
          if (room.status === "live" || v.mode === "now")
            router.push(`/live-room/${room.id}?space=${encodeURIComponent(space.id)}`);
          else router.push(`/community/spaces/${space.id}/live-sessions`);
        },
        onError: (e) =>
          setServerError(
            e.message || "Something went wrong. Please try again.",
          ),
      },
    );
  });

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        label="Create live room"
        placement="right"
        dismissible={!create.isPending}
      >
        <form
          onSubmit={submit}
          noValidate
          className="flex h-full min-h-0 flex-col"
        >
          <DialogHeader title="Create Live Room" onClose={onClose} />

          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div>
              <label
                htmlFor="room-title"
                className="mb-1.5 block text-sm text-ink"
              >
                Room Title
              </label>
              <input
                id="room-title"
                autoFocus
                placeholder="e.g. Weekly Money Talk"
                aria-invalid={Boolean(errors.title)}
                className={cn(fieldClass, errors.title && "border-danger")}
                {...register("title")}
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-danger">
                  {errors.title.message}
                </p>
              )}
            </div>

            <fieldset>
              <legend className="mb-2 text-sm text-ink">Start Options</legend>
              <div className="space-y-3">
                {OPTIONS.map((o) => {
                  const checked = mode === o.value;
                  return (
                    <div
                      key={o.value}
                      className="rounded-xl border border-line bg-white"
                    >
                      <label className="flex cursor-pointer items-center gap-3 p-3">
                        <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                          {o.icon}
                        </span>
                        <span className="flex-1">
                          <span className="block text-sm font-medium text-ink">
                            {o.title}
                          </span>
                          <span className="block text-xs text-ink-muted">
                            {o.hint}
                          </span>
                        </span>
                        <input
                          type="radio"
                          value={o.value}
                          className="peer sr-only"
                          {...register("mode")}
                        />
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-5 items-center justify-center rounded-full border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-200",
                            checked ? "border-brand-600" : "border-ink",
                          )}
                        >
                          {checked && (
                            <span className="size-2.5 rounded-full bg-brand-600" />
                          )}
                        </span>
                      </label>

                      {o.value === "later" && checked && (
                        <div className="grid grid-cols-2 gap-3 border-t border-line p-3">
                          <div>
                            <label
                              htmlFor="room-date"
                              className="mb-1.5 block text-xs text-ink"
                            >
                              Date
                            </label>
                            <input
                              id="room-date"
                              type="date"
                              min={todayYmd()}
                              aria-invalid={Boolean(errors.date)}
                              className={cn(
                                softField,
                                errors.date && "border-danger",
                              )}
                              {...register("date")}
                            />
                            {errors.date && (
                              <p
                                role="alert"
                                className="mt-1 text-xs text-danger"
                              >
                                {errors.date.message}
                              </p>
                            )}
                          </div>
                          <div>
                            <label
                              htmlFor="room-time"
                              className="mb-1.5 block text-xs text-ink"
                            >
                              Time
                            </label>
                            <div className="relative">
                              <select
                                id="room-time"
                                aria-invalid={Boolean(errors.time)}
                                className={cn(
                                  softField,
                                  "appearance-none pr-9",
                                  errors.time && "border-danger",
                                )}
                                {...register("time")}
                              >
                                {TIME_SLOTS.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown
                                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                                aria-hidden
                              />
                            </div>
                            {errors.time && (
                              <p
                                role="alert"
                                className="mt-1 text-xs text-danger"
                              >
                                {errors.time.message}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <Controller
              control={control}
              name="speakerIds"
              render={() => (
                <section aria-label="Who can speak?">
                  <h3 className="mb-2 text-sm text-ink">Who can speak?</h3>
                  {speakers.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setPicking(true)}
                      className="flex w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left hover:border-brand-200"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                        <Mic className="size-4" />
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-medium text-ink">
                          Select Speakers{" "}
                          <span className="font-normal text-ink-muted">
                            (Optional)
                          </span>
                        </span>
                        <span className="block text-xs text-ink-muted">
                          Choose members to invite as speakers
                        </span>
                      </span>
                      <ChevronRight
                        className="size-4 text-ink-muted"
                        aria-hidden
                      />
                    </button>
                  ) : (
                    <div className="rounded-xl border border-line bg-white p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-medium text-ink">
                          Speakers ({speakers.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setPicking(true)}
                          className="inline-flex items-center gap-1 text-sm font-medium text-brand-600"
                        >
                          <Plus className="size-4" aria-hidden /> Add More
                        </button>
                      </div>
                      <ul>
                        {speakers.map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center gap-3 py-2"
                          >
                            <PersonAvatar
                              name={p.name}
                              src={p.avatarUrl}
                              size={32}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-ink">
                                {p.name}
                              </span>
                              <span className="block truncate text-xs text-ink-muted">
                                @{p.username}
                              </span>
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${p.name}`}
                              onClick={() =>
                                commitSpeakers(
                                  speakers.filter((s) => s.id !== p.id),
                                )
                              }
                              className="rounded p-1 text-ink-muted hover:bg-surface-page hover:text-ink"
                            >
                              <X className="size-4" aria-hidden />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}
            />

            {serverError && (
              <p
                role="alert"
                className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
              >
                {serverError}
              </p>
            )}
          </div>

          <footer className="flex items-center justify-between px-6 py-5">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={create.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={create.isPending}>
              {mode === "now" ? "Go Live Now" : "Schedule Live"}
            </Button>
          </footer>
        </form>
      </Dialog>

      <SelectSpeakersDialog
        open={picking}
        spaceId={space.id}
        selected={speakers}
        onCancel={() => setPicking(false)}
        onContinue={commitSpeakers}
      />
    </>
  );
}
