import { z } from "zod";

/** Request and response shapes for `/spaces/*`. Grows one endpoint at a time. */

/** `POST /spaces` request body (from Swagger). */
export interface CreateSpaceInput {
  name: string;
  description: string;
  /** Category name as a plain string, e.g. "Business". */
  category: string;
  /** One string, not an array. */
  guidelines?: string;
  type: "CHANNEL" | "CIRCLE";
  minTier: string;
  isPrivate: boolean;
}

/** `PATCH /spaces/{id}` request body (from Swagger). Sent fields only. */
export interface UpdateSpaceInput {
  name?: string;
  description?: string;
  category?: string;
  /** One string, not an array. */
  guidelines?: string;
  minTier?: string;
  isPrivate?: boolean;
}

/** Space as the API returns it (taken from a real POST /spaces response). */
export const spaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().nullish(),
  description: z.string().nullish(),
  category: z.string().nullish(),
  guidelines: z.union([z.string(), z.array(z.string())]).nullish(),
  type: z.string().nullish(),
  minTier: z.string().nullish(),
  isPrivate: z.boolean().nullish(),
  streamChannelId: z.string().nullish(),
  number: z.number().nullish(),
  coverImageUrl: z.string().nullish(),
  archivedAt: z.string().nullish(),
  createdById: z.string().nullish(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});
export type ApiSpace = z.infer<typeof spaceSchema>;

/** `GET /spaces` returns a plain array. */
export const spaceListSchema = z.array(spaceSchema);
