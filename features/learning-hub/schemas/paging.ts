import { z } from "zod";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "./course-filters.schema";

export const pageSchema = z.coerce.number().int().min(1).catch(1);
export const pageSizeSchema = z.coerce
  .number()
  .refine((n): n is (typeof PAGE_SIZES)[number] =>
    (PAGE_SIZES as readonly number[]).includes(n)
  )
  .catch(DEFAULT_PAGE_SIZE);
export const ymdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .or(z.literal(""))
  .catch("");
