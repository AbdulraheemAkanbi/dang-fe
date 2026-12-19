import { z } from "zod";

export const EARLY_ACCESS_HOURS = [24, 48, 72, 96, 168] as const;

const money = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0), "Enter a valid amount, e.g. 18500");

export const dropFormSchema = z
  .object({
    title: z.string().trim().min(2, "Enter a drop title (at least 2 characters)").max(150, "Keep the title under 150 characters"),
    description: z.string().trim().max(2000, "Keep the description under 2,000 characters"),
    category: z.string().trim().max(60, "Keep the category under 60 characters"),
    contents: z
      .string()
      .refine((v) => v.split("\n").filter((l) => l.trim()).length <= 20, "Up to 20 items")
      .refine((v) => v.split("\n").every((l) => l.trim().length <= 120), "Keep each item under 120 characters"),
    minTier: z.enum(["FREE", "BABY", "BOSS", "LEADER", "INNER_CIRCLE"]),
    price: money,
    compareAtPrice: money,
    publishDate: z.string().min(1, "Choose a publish date"),
    publishTime: z.string().min(1, "Choose a publish time"),
    shopUrl: z
      .string()
      .trim()
      .min(1, "Add the shop link")
      .max(500, "Keep the link under 500 characters")
      .refine((v) => {
        try {
          return new URL(v).protocol === "https:";
        } catch {
          return false;
        }
      }, "Must be a valid https link"),
    earlyAccessHours: z.string().refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 168, "Between 1 and 168 hours"),
  })
  .refine((v) => v.compareAtPrice === "" || v.price !== "", { path: ["compareAtPrice"], message: "Add the price first" });

export type DropFormValues = z.infer<typeof dropFormSchema>;
