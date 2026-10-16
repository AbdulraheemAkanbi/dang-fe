import { z } from "zod";
import { pageSchema, pageSizeSchema, ymdSchema } from "./paging";

export const learnerFiltersSchema = z.object({
  search: z.string().catch(""),
  status: z.enum(["", "completed", "in_progress", "not_started"]).catch(""),
  tier: z.enum(["", "free", "insider", "inner_circle"]).catch(""),
  enrolledOn: ymdSchema,
  page: pageSchema,
  pageSize: pageSizeSchema,
});
export type LearnerFilters = z.infer<typeof learnerFiltersSchema>;
