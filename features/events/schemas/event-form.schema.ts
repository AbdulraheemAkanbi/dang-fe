import { z } from "zod";
import { zonedTimeToIso } from "@/lib/timezone";
import type { EventInput } from "../types";

export const EVENT_TZ = "Africa/Lagos";

export const KIND_OPTIONS = [
  { value: "live_room", label: "Live room" },
  { value: "workshop", label: "Workshop" },
  { value: "ama", label: "Ask me anything" },
  { value: "general", label: "General" },
] as const;

export const FORMAT_OPTIONS = [
  { value: "virtual", label: "Virtual" },
  { value: "in-person", label: "In-person" },
  { value: "hybrid", label: "Hybrid" },
] as const;

export const TIMEZONE_OPTIONS = [
  { value: "Africa/Lagos", label: "West Africa Time (Lagos)" },
  { value: "Europe/London", label: "London" },
  { value: "America/New_York", label: "New York" },
  { value: "Africa/Nairobi", label: "East Africa Time (Nairobi)" },
] as const;

export const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public" },
  { value: "members", label: "Members only" },
  { value: "inner-circle", label: "Inner Circle only" },
] as const;

const isHttps = (v: string) => {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

export const basicsSchema = z
  .object({
    title: z.string().trim().min(3, "Enter an event title (at least 3 characters)").max(140, "Keep it under 140 characters"),
    kind: z.enum(["live_room", "workshop", "ama", "general"], { message: "Choose an event type" }),
    category: z.string().trim().min(2, "Add a category, e.g. Finance"),
    description: z.string(),
    format: z.enum(["virtual", "in-person", "hybrid"], { message: "Choose a format" }),
    venue: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (v.format === "virtual" && v.venue && !isHttps(v.venue))
      ctx.addIssue({ code: "custom", path: ["venue"], message: "Virtual events need an https meeting link" });
  });

export const scheduleSchema = z
  .object({
    startDate: z.string().min(1, "Choose a start date"),
    startTime: z.string().min(1, "Choose a start time"),
    endDate: z.string().min(1, "Choose an end date"),
    endTime: z.string().min(1, "Choose an end time"),
    price: z.string().trim().refine((v) => v === "" || /^\d+$/.test(v), "Enter a whole naira amount, or leave blank for free"),
    timezone: z.string().min(1),
    capacity: z.string().trim().refine((v) => /^\d+$/.test(v) && Number(v) > 0, "Enter how many people can attend"),
    visibility: z.enum(["public", "members", "inner-circle"]),
  })
  .superRefine((v, ctx) => {
    if (v.startDate && v.startTime && v.endDate && v.endTime && `${v.endDate}T${v.endTime}` <= `${v.startDate}T${v.startTime}`)
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "End must be after the start" });
  });

export const mediaSchema = z.object({
  tags: z.string(),
  cohosts: z.array(z.object({ name: z.string() })),
  moderators: z.array(z.object({ name: z.string() })),
  publish: z.enum(["draft", "published"]),
});

export type BasicsValues = z.infer<typeof basicsSchema>;
export type ScheduleValues = z.infer<typeof scheduleSchema>;
export type MediaValues = z.infer<typeof mediaSchema>;

export function toEventInput(
  b: BasicsValues,
  s: ScheduleValues,
  m: MediaValues,
  coverUrl: string | undefined
): EventInput {
  return {
    title: b.title.trim(),
    category: b.category.trim(),
    kind: b.kind,
    format: b.format,
    description: b.description,
    venue: b.venue.trim(),
    startsAt: zonedTimeToIso(s.startDate, s.startTime, s.timezone),
    endsAt: zonedTimeToIso(s.endDate, s.endTime, s.timezone),
    timezone: s.timezone,
    visibility: s.visibility,
    capacity: Number(s.capacity),
    price: s.price ? Number(s.price) : 0,
    ...(coverUrl ? { coverUrl } : {}),
    cohosts: m.cohosts.map((c) => c.name.trim()).filter(Boolean),
    moderators: m.moderators.map((c) => c.name.trim()).filter(Boolean),
    tags: m.tags.split(",").map((t) => t.trim()).filter(Boolean),
    status: m.publish,
  };
}

/** Minimal draft used by the calendar's quick "Create New" modal. */
export function quickDraft(title: string, format: EventInput["format"], startsAt: string): EventInput {
  return {
    title,
    category: "",
    kind: "general",
    format,
    description: "",
    venue: "",
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + 3_600_000).toISOString(),
    timezone: EVENT_TZ,
    visibility: "members",
    capacity: 0,
    price: 0,
    cohosts: [],
    tags: [],
    status: "draft",
  };
}
