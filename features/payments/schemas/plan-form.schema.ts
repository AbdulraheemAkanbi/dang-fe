import { z } from "zod";

const price = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v.replace(/,/g, "")), {
    message: "Enter a valid amount",
  });

export const planFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Plan name must be at least 3 characters")
      .max(60, "Keep the name under 60 characters"),
    description: z
      .string()
      .trim()
      .min(10, "Add a short description members will see")
      .max(160, "Keep the description under 160 characters"),
    iconUrl: z.string().optional(),
    iconName: z.string().optional(),
    currency: z.enum(["NGN", "USD"]),
    monthlyPrice: price,
    annualPrice: price,
    access: z
      .array(z.enum(["community", "live", "leaderboard", "inner_circle"]))
      .min(1, "Choose at least one access rule"),
    benefits: z
      .array(z.object({ value: z.string().trim().max(80, "Keep it under 80 characters") }))
      .max(8, "Up to 8 benefits"),
  })
  .refine((v) => v.monthlyPrice !== "" || v.annualPrice !== "", {
    path: ["monthlyPrice"],
    message: "Set a monthly or annual price",
  });

export type PlanFormValues = z.infer<typeof planFormSchema>;

export const parsePrice = (v: string): number | undefined =>
  v.trim() === "" ? undefined : Number(v.replace(/,/g, ""));
