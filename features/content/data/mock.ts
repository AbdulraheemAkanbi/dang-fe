import type { ContentAccess, ContentItem, ContentType, TierViews, TimeZoneMode } from "../types";

const HOUR = 3_600_000;
// Seed times on the hour so the table reads "12 Oct 2026, 6:00 PM".
const NOW = Math.floor(Date.now() / HOUR) * HOUR;
const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

export const FOUNDER = "Ifedayo";

/** Members who can open content at each access level (shown in the access picker). */
export const AUDIENCE: Record<ContentAccess, number> = {
  everyone: 2102,
  baby: 2102,
  boss: 1690,
  leader: 818,
};

/** Tier sizes, used for "Who watched it". */
export const TIER_SIZE = { baby: 1412, boss: 1240, leader: 818 } as const;

export const ACCESS_LABEL: Record<ContentAccess, string> = {
  everyone: "Everyone with a membership",
  baby: "Dang Baby and up",
  boss: "Dang Boss and up",
  leader: "Dang Leader only",
};
/** Short label for the table column. */
export const ACCESS_SHORT: Record<ContentAccess, string> = {
  everyone: "Everyone",
  baby: "Dang Baby",
  boss: "Dang Boss",
  leader: "Dang Leader",
};

export const TYPE_LABEL: Record<ContentType, string> = { video: "Video", audio: "Audio", read: "Read" };
export const TYPE_UNIT: Record<ContentType, string> = { video: "watch", audio: "listen", read: "read" };

export const TIMEZONE_OPTIONS: ReadonlyArray<{ value: TimeZoneMode; label: string; description: string }> = [
  { value: "local", label: "Each member’s local time", description: "6:00 AM wherever they are" },
  { value: "wat", label: "One time everywhere", description: "6:00 AM WAT for all members" },
  { value: "lagos", label: "Lagos only", description: "WAT • UTC+1" },
  { value: "london", label: "London only", description: "GMT • UTC+0" },
];

const SEED: ReadonlyArray<readonly [ContentType, string, number]> = [
  ["video", "What I wish I knew before starting DANG Lifestyle", 8],
  ["read", "Morning reflection: on rest", 4],
  ["audio", "Building a business while raising small children", 22],
  ["video", "The money conversation nobody is having", 14],
  ["read", "Evening reflection: what you carried today", 3],
  ["audio", "How I priced my first product", 17],
  ["video", "Founding members, thank you", 6],
  ["read", "Things I would tell my 25 year old self", 5],
  ["video", "Saying no without guilt", 9],
  ["audio", "Hiring your first assistant", 19],
  ["read", "A letter on starting again", 6],
  ["video", "Inside the DANG studio", 11],
  ["audio", "Pricing services in naira and dollars", 24],
  ["read", "What a slow week taught me", 4],
];

const PARAGRAPH =
  "<p>I started DANG Lifestyle with no supplier, no studio and a borrowed camera. Here is everything I got wrong in the first year, and the three things I would do differently if I were starting again this morning.</p>";

function tierViews(views: number, access: ContentAccess): TierViews[] {
  const tiers = (["baby", "boss", "leader"] as const).filter(
    (t) => access === "everyone" || access === "baby" || (access === "boss" ? t !== "baby" : t === "leader")
  );
  const share = [0.46, 0.37, 0.17];
  return tiers.map((tier) => ({
    tier,
    total: TIER_SIZE[tier],
    viewed: Math.min(TIER_SIZE[tier], Math.round(views * (share[(["baby", "boss", "leader"] as const).indexOf(tier)] ?? 0.3))),
  }));
}

const ACCESS_CYCLE: ContentAccess[] = ["everyone", "everyone", "boss", "leader", "everyone", "boss", "leader", "everyone", "baby", "everyone"];

/** 57 items: 48 published, 6 scheduled, 3 drafts — newest first. */
function seed(): ContentItem[] {
  const items: ContentItem[] = [];
  for (let i = 0; i < 57; i += 1) {
    const [type, baseTitle, minutes] = SEED[i % SEED.length]!;
    const round = Math.floor(i / SEED.length);
    const title = round ? `${baseTitle} (part ${round + 1})` : baseTitle;
    // Items 4–6 and three later ones are scheduled; the last three are drafts.
    const status = i === 7 || i === 30 || i === 45 ? "draft" : [4, 5, 6, 20, 33, 50].includes(i) ? "scheduled" : "published";
    const access = ACCESS_CYCLE[i % ACCESS_CYCLE.length]!;
    const publishedHoursAgo = 24 * (16 + i * 2) - 18;
    const views = status === "published" ? Math.max(120, Math.round(2410 / (1 + i * 0.35))) : 0;
    const publishAt =
      status === "published" ? at(-publishedHoursAgo) : status === "scheduled" ? at(24 * (6 + items.filter((x) => x.status === "scheduled").length)) : undefined;
    items.push({
      id: `c${i + 1}`,
      type,
      title,
      description: type === "read" ? "" : PARAGRAPH,
      article: type === "read" ? `<p>There is a particular kind of tired that sleep does not fix.</p><p>${"I felt it for most of 2024. ".repeat(minutes * 6)}</p>` : "",
      videoUrl: type === "video" ? "https://youtu.be/8kL2pQn4xWc" : undefined,
      durationLabel: `${minutes} min ${TYPE_UNIT[type]}`,
      access,
      status,
      publishAt,
      timezone: "local",
      pinned: i === 0,
      push: true,
      newBadge: status === "published" && i < 3,
      views,
      viewsLast24h: status === "published" ? Math.round(views * 0.13) : 0,
      completion: status === "published" ? [71, 64, 58, 69, 62, 75, 55][i % 7]! : 0,
      saved: Math.round(views * 0.076),
      replies: status === "published" ? Math.round(views * 0.026) : 0,
      tierViews: tierViews(views, access),
      createdAt: at(-(publishedHoursAgo + 48)),
      updatedAt: at(-(i + 1)),
    });
  }
  return items;
}

export const contentStore: ContentItem[] = seed();

export const emptyTierViews = tierViews;
