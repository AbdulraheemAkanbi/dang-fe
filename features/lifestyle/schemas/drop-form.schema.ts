import { z } from "zod";

export const EARLY_ACCESS_HOURS = [24, 48, 72, 96] as const;

export const dropFormSchema = z.object({
  title: z.string().trim().min(3, "Enter a drop title (at least 3 characters)").max(80, "Keep the title under 80 characters"),
  description: z.string().trim().max(500, "Keep the description under 500 characters"),
  price: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0), "Enter a valid amount, e.g. 18500"),
  publishDate: z.string().min(1, "Choose a publish date"),
  publishTime: z.string().min(1, "Choose a publish time"),
  shopUrl: z
    .string()
    .trim()
    .min(1, "Add the shop link")
    .refine((v) => {
      try {
        return new URL(v).protocol === "https:";
      } catch {
        return false;
      }
    }, "Must be a valid https link"),
  earlyAccessHours: z.enum(["24", "48", "72", "96"]),
});

export type DropFormValues = z.infer<typeof dropFormSchema>;
