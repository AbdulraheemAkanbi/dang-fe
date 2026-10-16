import { z } from "zod";
import { zonedTimeToIso } from "@/lib/timezone";
import type { CreateSessionPayload } from "../types";

export const DURATION_OPTIONS = [30, 45, 60, 90, 120].map((m) => ({
  value: String(m),
  label: `${m} min`,
}));

export const TIME_ZONE_OPTIONS = [
  { value: "Africa/Lagos", label: "WAT (Lagos)" },
  { value: "Europe/London", label: "London" },
  { value: "Africa/Nairobi", label: "EAT (Nairobi)" },
  { value: "Africa/Johannesburg", label: "SAST (Johannesburg)" },
  { value: "America/New_York", label: "Eastern (New York)" },
  { value: "America/Los_Angeles", label: "Pacific (Los Angeles)" },
] as const;

export const START_TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return {
    value: `${String(h).padStart(2, "0")}:${m}`,
    label: `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`,
  };
});

export const sessionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Session title is required")
    .max(120, "Title must be 120 characters or fewer"),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer"),
  date: z.string().min(1, "Date is required"),
  startTime: z.string().min(1, "Start time is required"),
  timeZone: z.string().min(1),
  durationMins: z.string().min(1, "Duration is required"),
  requiredTier: z.enum(["free", "insider", "inner_circle"]),
  participantLimit: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^[1-9]\d*$/.test(v),
      "Enter a whole number greater than 0"
    ),
});
export type SessionFormValues = z.infer<typeof sessionSchema>;

export const SESSION_DEFAULTS: SessionFormValues = {
  title: "",
  description: "",
  date: "",
  startTime: "",
  timeZone: "Africa/Lagos",
  durationMins: "60",
  requiredTier: "free",
  participantLimit: "",
};

export function toSessionPayload(
  values: SessionFormValues,
  courseId: string
): CreateSessionPayload {
  return {
    courseId,
    title: values.title,
    description: values.description,
    startsAt: zonedTimeToIso(values.date, values.startTime, values.timeZone),
    timeZone: values.timeZone,
    durationMins: Number(values.durationMins),
    requiredTier: values.requiredTier,
    participantLimit:
      values.participantLimit === "" ? null : Number(values.participantLimit),
  };
}
