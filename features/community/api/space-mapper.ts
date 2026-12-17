import type { ApiSpace } from "@/services/contracts/spaces.contract";
import type {
  ApiAdminSpace,
  ApiAdminSpaceStats,
} from "@/services/contracts/admin-spaces.contract";
import type { CommunityOverview, OverviewStat, Space } from "../type";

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
    coverUrl: s.coverImageUrl ?? "/images/course-cover.png",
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

/** A space from the admin endpoints: the plain fields plus the real counts and last activity. */
export function toAdminSpace(s: ApiAdminSpace, createdByName = ""): Space {
  const base = toSpace(s);
  return {
    ...base,
    code: s.code ?? base.code,
    memberCount: s.members ?? 0,
    moderatorCount: s.moderators ?? 0,
    postCount: s.posts ?? 0,
    // Null when nothing has happened yet; the last update stands in for it.
    lastActivityAt: s.lastActivityAt ?? base.updatedAt,
    createdBy: createdByName,
  };
}

const stat = (
  id: OverviewStat["id"],
  label: string,
  c: { value: number; changePercent?: number | null },
  periodLabel: string,
): OverviewStat => ({
  id,
  label,
  value: c.value,
  // No previous period to compare with (changePercent is null): shown as 0%.
  trend: { changePercent: c.changePercent ?? 0, periodLabel },
});

/** GET /admin/spaces/stats as the Community overview. The API sends no "recent activity" list. */
export function toCommunityOverview(s: ApiAdminSpaceStats): CommunityOverview {
  return {
    stats: [
      stat("total", "Total Spaces", s.cards.totalSpaces, "vs start of month"),
      stat(
        "active",
        "Active Spaces",
        s.cards.activeSpaces,
        "vs previous 30 days",
      ),
      stat(
        "members",
        "Total Members",
        s.cards.totalMembers,
        "vs start of month",
      ),
      stat("posts", "Total Posts", s.cards.totalPosts, "vs start of month"),
    ],
    activity: s.trend.map((t) => ({
      label: new Date(t.month).toLocaleDateString("en-GB", {
        month: "short",
        timeZone: "UTC",
      }),
      posts: t.posts,
      replies: t.replies,
    })),
    mostActive: s.mostActive.map((m) => ({
      id: m.id,
      name: m.name,
      coverUrl: "/images/course-cover.png",
      memberCount: m.members ?? 0,
      newPosts: m.postsLast30Days ?? 0,
      lastActivityAt: m.lastActivityAt ?? EPOCH,
    })),
    recent: [],
  };
}
