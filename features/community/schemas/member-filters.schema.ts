import { z } from "zod";
import {
  pageSchema,
  pageSizeSchema,
} from "@/features/learning-hub/schemas/paging";

export const memberFiltersSchema = z.object({
  search: z.string().catch(""),
  status: z.enum(["all", "active", "inactive"]).catch("all"),
  role: z.enum(["member", "moderator"]).catch("member"),
  page: pageSchema,
  pageSize: pageSizeSchema,
});

export type MemberFilters = z.infer<typeof memberFiltersSchema>;
