import { z } from "zod";
import {
  pageSchema,
  pageSizeSchema,
} from "@/features/learning-hub/schemas/paging";

export const spaceFiltersSchema = z.object({
  search: z.string().catch(""),
  category: z.string().catch(""),
  status: z.enum(["all", "active", "inactive"]).catch("all"),
  view: z.enum(["list", "grid"]).catch("list"),
  page: pageSchema,
  pageSize: pageSizeSchema,
});

export type SpaceFilters = z.infer<typeof spaceFiltersSchema>;
