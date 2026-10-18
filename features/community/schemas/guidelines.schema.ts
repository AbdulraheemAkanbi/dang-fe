import { z } from "zod";

export const guidelinesSchema = z.object({
  guidelines: z
    .array(
      z.object({
        text: z
          .string()
          .trim()
          .min(1, "Guideline cannot be empty")
          .max(200, "Keep it under 200 characters"),
      })
    )
    .max(10, "Maximum of 10 guidelines"),
});

export type GuidelinesValues = z.infer<typeof guidelinesSchema>;
