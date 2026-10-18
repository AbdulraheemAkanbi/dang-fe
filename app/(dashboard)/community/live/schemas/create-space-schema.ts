import { z } from "zod";
import { spaceFormSchema } from "../../../../../features/community/schemas/space-form.schema";

export const COVER_MAX_BYTES = 5 * 1024 * 1024;
export const COVER_TYPES = ["image/png", "image/jpeg"] as const;

/** Create-space form = the shared name/category/description rules + free-text community rules. */
export const createSpaceSchema = spaceFormSchema.extend({
  rules: z.string().max(2000, "Keep community rules under 2,000 characters"),
});
export type CreateSpaceValues = z.infer<typeof createSpaceSchema>;

/** One rule per line → trimmed, non-empty guidelines. */
export const parseRules = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

export function validateCover(file: File): string | null {
  if (!(COVER_TYPES as readonly string[]).includes(file.type))
    return "Use a PNG or JPG image";
  if (file.size > COVER_MAX_BYTES) return "Image must be 5 MB or smaller";
  return null;
}
