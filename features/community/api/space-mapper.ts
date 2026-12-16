import type { ApiSpace } from "@/services/contracts/spaces.contract";
import type { Space } from "../type";

const EPOCH = new Date(0).toISOString();

export function toSpace(s: ApiSpace): Space {
  const createdAt = s.createdAt ?? EPOCH;
  return {
    id: s.id,
    code: s.id.slice(0, 8).toUpperCase(),
    name: s.name,
    slug: s.slug ?? "",
    description: s.description ?? "",
    category: {
      id: (s.category ?? "").toLowerCase(),
      name: s.category ?? "Uncategorized",
    },
    minimumTier: "free",
    isActive: !s.archivedAt,
    coverUrl: "/images/course-cover.png",
    coverFileName: "",
    guidelines: Array.isArray(s.guidelines)
      ? s.guidelines
      : (s.guidelines ?? "").split(/\n+/).filter(Boolean),
    memberCount: s.memberCount ?? 0,
    moderatorCount: s.moderatorCount ?? 0,
    postCount: s.postsThisWeek ?? 0,
    createdAt,
    updatedAt: s.updatedAt ?? createdAt,
    lastActivityAt: s.updatedAt ?? createdAt,
    createdBy: "",
  };
}
