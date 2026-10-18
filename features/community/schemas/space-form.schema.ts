import { z } from "zod";

export const spaceFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Name must be at least 3 characters")
    .max(60, "Keep it under 60 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Add a short description (10+ characters)")
    .max(400, "Keep it under 400 characters"),
  categoryId: z.string().min(1, "Select a category"),
});

export type SpaceFormValues = z.infer<typeof spaceFormSchema>;
