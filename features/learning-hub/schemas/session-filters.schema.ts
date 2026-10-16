import { z } from "zod";
import { pageSchema, pageSizeSchema, ymdSchema } from "./paging";

export const sessionFiltersSchema = z.object({
  search: z.string().catch(""),
  status: z.enum(["", "live", "scheduled", "completed", "cancelled"]).catch(""),
  startDate: ymdSchema,
  page: pageSchema,
  pageSize: pageSizeSchema,
});
export type SessionFilters = z.infer<typeof sessionFiltersSchema>;
