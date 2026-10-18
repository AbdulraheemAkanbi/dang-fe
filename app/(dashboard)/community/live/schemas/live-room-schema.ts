import { z } from "zod";
import type { StartMode } from "../type";

export const TIME_SLOTS: readonly string[] = Array.from(
  { length: 48 },
  (_, i) => {
    const h = String(Math.floor(i / 2)).padStart(2, "0");
    return `${h}:${i % 2 === 0 ? "00" : "30"}`;
  }
);

export const todayYmd = (): string => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

export const liveRoomSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Enter a room title (at least 3 characters)")
      .max(100, "Keep the title under 100 characters"),
    mode: z.enum(["now", "later"]),
    date: z.string(),
    time: z.string(),
    speakerIds: z.array(z.string()),
  })
  .superRefine((v, ctx) => {
    if (v.mode !== "later") return;
    if (!v.date) {
      ctx.addIssue({
        code: "custom",
        path: ["date"],
        message: "Choose a date",
      });
    }
    if (!v.time) {
      ctx.addIssue({
        code: "custom",
        path: ["time"],
        message: "Choose a time",
      });
    }
    if (
      v.date &&
      v.time &&
      new Date(`${v.date}T${v.time}`).getTime() <= Date.now()
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["time"],
        message: "Pick a time in the future",
      });
    }
  });

export type LiveRoomFormValues = z.infer<typeof liveRoomSchema>;

export const toScheduledAt = (v: {
  mode: StartMode;
  date: string;
  time: string;
}): string | null =>
  v.mode === "now" ? null : new Date(`${v.date}T${v.time}`).toISOString();
