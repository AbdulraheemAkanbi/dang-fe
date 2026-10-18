import type { SelectOption } from "@/types/common";
import type { NamedRef } from "../type";

/** Static until `GET /spaces/categories` exists. */
export const SPACE_CATEGORIES: readonly NamedRef[] = [
  { id: "finance", name: "Finance" },
  { id: "career", name: "Career" },
  { id: "business", name: "Business" },
  { id: "wellness", name: "Wellness" },
  { id: "faith", name: "Faith" },
  { id: "relationships", name: "Relationships" },
];

export const SPACE_CATEGORY_OPTIONS: SelectOption[] = SPACE_CATEGORIES.map(
  (c) => ({ value: c.id, label: c.name })
);
