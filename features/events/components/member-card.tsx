"use client";

import { Bookmark, CalendarDays, MapPin, Users } from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import type { DangEvent } from "../types";
import { formatCardDate } from "./format";

export type PreviewableEvent = Pick<
  DangEvent,
  "title" | "category" | "coverUrl" | "startsAt" | "format" | "venue" | "price" | "capacity" | "registrations" | "cohosts" | "host"
>;

function place(e: PreviewableEvent): string {
  if (e.format === "virtual") return "Virtual";
  return e.venue || "Venue to be announced";
}

/** The event card as it appears in the member app. */
export function MemberEventCard({ event, className }: { event: PreviewableEvent; className?: string }) {
  const seatsLeft = Math.max(0, event.capacity - event.registrations);
  return (
    <article className={cn("overflow-hidden rounded-3xl border border-line bg-[#f7f7f3]", className)}>
      <div className="relative h-[260px] bg-gradient-to-br from-brand-200 to-brand-700">
        {event.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.coverUrl} alt="" className="absolute inset-0 size-full object-cover object-[50%_20%]" />
        )}
        <span className="absolute left-4 top-4 rounded-full bg-black/55 px-3.5 py-1.5 text-xl font-medium text-white">
          {event.category || "Category"}
        </span>
        <span aria-hidden className="absolute right-4 top-4 flex size-12 items-center justify-center rounded-full bg-black/55 text-white">
          <Bookmark className="size-6" />
        </span>
        {event.capacity > 0 && (
          <span className="absolute bottom-3 left-4 flex items-center gap-2 text-xl font-medium text-[#ff8a65]">
            <span className="size-2.5 rounded-full bg-[#ff8a65]" />
            {seatsLeft} seats left
          </span>
        )}
      </div>
      <div className="space-y-2.5 px-5 pb-6 pt-6">
        <h3 className="mb-3 text-2xl font-medium text-ink">{event.title || "Event title"}</h3>
        <p className="flex items-center gap-2.5 text-xl text-ink-muted">
          <CalendarDays className="size-4 text-brand-500" aria-hidden />
          {event.startsAt ? formatCardDate(event.startsAt) : "Date to be announced"}
        </p>
        <p className="flex items-center gap-2.5 text-xl text-ink-muted">
          <MapPin className="size-4 text-brand-500" aria-hidden />
          {place(event)}
        </p>
        <p className="flex items-center gap-2.5 text-xl text-ink-muted">
          <Users className="size-4 text-brand-500" aria-hidden />
          {event.cohosts[0] ?? event.host.name}
        </p>
        <div className="flex items-center justify-between pt-3">
          <p className="text-[26px] font-semibold text-ink">{event.price ? formatMoney(event.price, "NGN") : "Free"}</p>
          <span aria-hidden className="rounded-full bg-brand-500 px-5 py-2.5 text-2xl font-semibold text-white">
            RSVP
          </span>
        </div>
      </div>
    </article>
  );
}

export function EventPreviewDialog({ event, onClose }: { event: DangEvent | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(event)} onClose={onClose} label="Event preview" placement="center" className="max-w-[640px]">
      <DialogHeader title="How members will see this event" onClose={onClose} />
      <div className="p-6">{event && <MemberEventCard event={event} />}</div>
    </Dialog>
  );
}
