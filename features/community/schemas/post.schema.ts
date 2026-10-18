import { z } from "zod";

export const postSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write something first")
    .max(2000, "Keep it under 2000 characters"),
});

export type PostValues = z.infer<typeof postSchema>;
