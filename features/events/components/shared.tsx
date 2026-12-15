import { CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { DangEvent, EventFormat } from "../types";
import { bucketOf } from "@/services/events.service";

export const FORMAT_LABEL: Record<EventFormat, string> = {
  virtual: "Virtual",
  "in-person": "In-Person",
  hybrid: "Hybrid",
};

export function FormatBadge({ format }: { format: EventFormat }) {
  const tone = format === "virtual" ? "success" : format === "in-person" ? "pink" : "info";
  return <Badge tone={tone} className="whitespace-nowrap text-xs">{format === "in-person" ? "In-person" : FORMAT_LABEL[format]}</Badge>;
}

export function EventThumb({ event, className }: { event: Pick<DangEvent, "coverUrl" | "title">; className?: string }) {
  if (event.coverUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={event.coverUrl} alt="" className={cn("size-[46px] shrink-0 rounded-md object-cover", className)} />;
  return (
    <span aria-hidden className={cn("flex size-[46px] shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-500", className)}>
      <CalendarDays className="size-5" />
    </span>
  );
}

export function EventCell({ event, subtitle }: { event: DangEvent; subtitle?: string }) {
  return (
    <span className="flex items-center gap-3">
      <EventThumb event={event} />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[15px] font-medium text-ink">{event.title}</span>
        <span className="mt-1 block truncate text-sm text-ink-muted">
          {subtitle ?? `${event.category} · ${FORMAT_LABEL[event.format]}`}
        </span>
      </span>
    </span>
  );
}

export function RegistrationBar({ value, max }: { value: number; max: number }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span className="block w-24">
      <span className="text-[15px] text-ink">
        {value}/{max}
      </span>
      <span
        role="progressbar"
        aria-label="Registrations"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-line"
      >
        <span className="block h-full rounded-full bg-[#7c3aed]" style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}

const STATUS: Record<string, { label: string; dot: string }> = {
  live: { label: "Live", dot: "bg-danger" },
  drafts: { label: "Draft", dot: "bg-warning" },
  upcoming: { label: "Published", dot: "bg-success" },
  past: { label: "Ended", dot: "bg-ink-subtle" },
  cancelled: { label: "Cancelled", dot: "bg-danger" },
};

export function EventStatusPill({ event }: { event: DangEvent }) {
  const s = STATUS[bucketOf(event)] ?? STATUS.upcoming!;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-2 py-0.5 text-xs text-ink">
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export function SectionCount({ value }: { value: number }) {
  return <span className="rounded-md bg-[#e2581c] px-2 py-0.5 text-sm font-medium text-white">{value}</span>;
}
