import { CURRENT_ADMIN } from "@/config/current-admin";
import { SPACE_CATEGORIES } from "@/features/community/data/options";
import {
  NamedRef,
  Space,
  SpaceMember,
  MemberCandidate,
  SpacePost,
  PendingPost,
  CommunityOverview,
} from "../type";

export const SPACE_COVER = "/images/course-cover.png";

const NOW = Date.now();
const ago = (hours: number): string =>
  new Date(NOW - hours * 3_600_000).toISOString();
const cat = (id: string): NamedRef =>
  SPACE_CATEGORIES.find((c) => c.id === id) ?? { id, name: id };

const SEEDS: ReadonlyArray<readonly [string, string, string, boolean]> = [
  [
    "Wealth Building",
    "finance",
    "A space for entrepreneurs, founders, and business owners to discuss strategy, operations, marketing, funding, and growing a business with integrity.",
    true,
  ],
  [
    "Financial Freedom",
    "finance",
    "Budgeting, saving and investing conversations for Naija girls building wealth.",
    true,
  ],
  [
    "Investment Strategies",
    "finance",
    "Stocks, mutual funds and treasury bills explained simply.",
    true,
  ],
  [
    "Real Estate Insights",
    "finance",
    "From renting smart to buying your first property.",
    true,
  ],
  [
    "Passive Income Ideas",
    "business",
    "Ideas, pricing and accountability for building income streams.",
    true,
  ],
  [
    "Career Climbers",
    "career",
    "Share wins, swap job leads and get feedback on your CV and interviews.",
    true,
  ],
  [
    "Founders Lounge",
    "business",
    "Early-stage founders sharing lessons and wins.",
    true,
  ],
  [
    "Wellness Circle",
    "wellness",
    "Gentle check-ins on mental health, rest and self-care.",
    true,
  ],
  [
    "Faith & Purpose",
    "faith",
    "Prayer requests, devotionals and purpose-driven living.",
    true,
  ],
  [
    "Love & Boundaries",
    "relationships",
    "Honest talk about dating, marriage and healthy boundaries.",
    true,
  ],
  [
    "Remote Work Naija",
    "career",
    "Landing and thriving in remote roles from Nigeria.",
    true,
  ],
  [
    "Fit & Fabulous",
    "wellness",
    "Workouts, meal prep and healthy habits that fit our lifestyle.",
    false,
  ],
  [
    "Content Creators",
    "business",
    "Grow an audience and monetise your content.",
    false,
  ],
  [
    "Mentorship Corner",
    "career",
    "Get matched with mentors across industries.",
    true,
  ],
  [
    "Mindful Mornings",
    "wellness",
    "Daily prompts to start your day grounded.",
    false,
  ],
  [
    "Marriage Matters",
    "relationships",
    "Candid conversations for wives and wives-to-be.",
    true,
  ],
  [
    "Bible Study Group",
    "faith",
    "Weekly passages and group reflections.",
    true,
  ],
  [
    "Tax & Compliance",
    "finance",
    "Freelancer and small-business tax made simple.",
    false,
  ],
  [
    "Women in Tech",
    "career",
    "Engineers, designers and PMs supporting each other.",
    true,
  ],
  [
    "Skincare Society",
    "wellness",
    "Routines, products and ingredient deep-dives.",
    false,
  ],
];

export const spaceStore: Space[] = SEEDS.map(
  ([name, category, description, isActive], i) => ({
    id: `space-${i + 1}`,
    code: `SP-${String(148 - i).padStart(4, "0")}`,
    name,
    slug: name
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, ""),
    description,
    category: cat(category),
    minimumTier: "free",
    isActive,
    coverUrl: SPACE_COVER,
    coverFileName: `cover-${name.toLowerCase().split(" ")[0] ?? "space"}.jpg`,
    guidelines: [
      "Be respectful and supportive of fellow builders.",
      "Stay on topic — business, entrepreneurship, and operations.",
      "Encourage honest, constructive discussions.",
      "No spam or unsolicited promotions.",
    ],
    memberCount: i === 0 ? 424 : 120 + ((i * 337) % 2400),
    moderatorCount: i === 0 ? 3 : 2 + (i % 4),
    postCount: 40 + ((i * 211) % 900),
    createdAt: i === 0 ? "2025-03-12T09:00:00.000Z" : ago(24 * (400 - i * 17)),
    updatedAt: i === 0 ? "2026-09-28T09:00:00.000Z" : ago(24 * (20 + i)),
    lastActivityAt: ago(1 + ((i * 7) % 90)),
    createdBy: "Chinedu A. (Admin)",
  })
);

const NAMES = [
  "Amara Johnson",
  "Olayinka Ademola",
  "Nkechi Okonkwo",
  "Emeka Chukwudi",
  "Amina Yusuf",
  "Tunde Balogun",
  "Kwame Nkrumah",
  "Zara Ali",
  "Jamal Thompson",
  "Aisha Aminu",
  "Maya Patel",
  "Nina Patel",
];
const handle = (name: string, n: number): string =>
  `@${(name.split(" ")[0] ?? "user").toLowerCase()}${
    n % 7 === 0 ? "" : String.fromCharCode(65 + (n % 26))
  }`;

/** Members per space, generated deterministically so lists are stable between calls. */
export const memberStore = new Map<string, SpaceMember[]>(
  spaceStore.map((space, s) => {
    const members: SpaceMember[] = Array.from({ length: 38 }, (_, i) => {
      const name = NAMES[(s + i) % NAMES.length] ?? "Member";
      const role = i < space.moderatorCount ? "moderator" : "member";
      return {
        id: `${space.id}-m-${i}`,
        name,
        username: handle(name, i + s),
        role,
        isActive: i % 3 !== 2,
        joinedAt: ago(24 * (300 - i * 6)),
        ...(role === "moderator"
          ? { assignedAt: ago(24 * (150 - i * 9)) }
          : {}),
        lastActiveAt: ago(0.1 + ((i * 11) % 900)),
      };
    });
    return [space.id, members];
  })
);

export const candidateStore: MemberCandidate[] = Array.from(
  { length: 30 },
  (_, i) => {
    const name = NAMES[i % NAMES.length] ?? "Member";
    return { id: `cand-${i + 1}`, name, username: handle(name, i + 40) };
  }
);

export const postStore = new Map<string, SpacePost[]>(
  spaceStore.map((space) => {
    const posts: SpacePost[] = Array.from({ length: 10 }, (_, i) => {
      const name = NAMES[(i * 2 + 9) % NAMES.length] ?? "Aisha Aminu";
      return {
        id: `${space.id}-post-${i + 1}`,
        spaceId: space.id,
        author: {
          id: `author-${i}`,
          name,
          role: i % 2 === 0 ? "moderator" : "member",
        },
        body: "Let’s talk about the incredible power of perseverance and how it can change your life. 🚀",
        tag: `#${space.category.name}`,
        createdAt: ago(0.5 + i * 9),
        isPinned: i === 0,
        likeCount: 112,
        replyCount: 26,
      };
    });
    return [space.id, posts];
  })
);

export const MODERATION_IMAGE = "/images/moderation-savings.svg";

const PENDING_BODY =
  "I’ve been learning how to be more intentional with money and would love to hear how other members approach saving and investing. Any tips?";

/** Every second space starts with an empty queue so both sidebar states are reachable. */
export const pendingStore = new Map<string, PendingPost[]>(
  spaceStore.map((space, s) => {
    const count = [5, 0, 3, 0][s % 4] ?? 0;
    const posts: PendingPost[] = Array.from({ length: count }, (_, i) => {
      const name = NAMES[(i * 3 + s) % NAMES.length] ?? "Aisha Aminu";
      const author = {
        id: `pending-author-${s}-${i}`,
        name,
        role: "member" as const,
      };
      return {
        id: `${space.id}-pending-${i + 1}`,
        spaceId: space.id,
        author,
        body:
          i === 0
            ? PENDING_BODY
            : "Let’s talk about the incredible power of perseverance and how it can change your life. 🚀",
        tag: `#${space.category.name}`,
        imageUrl: i % 2 === 0 ? MODERATION_IMAGE : undefined,
        createdAt: ago(0.2 + i * 0.4),
        thread:
          i === 0
            ? [1, 2].map((n) => ({
                id: `${space.id}-pending-${i + 1}-reply-${n}`,
                author,
                body: PENDING_BODY,
                createdAt: ago(0.2),
              }))
            : [],
      };
    });
    return [space.id, posts];
  })
);

export const overviewMock: CommunityOverview = {
  stats: [
    {
      id: "total",
      label: "Total Spaces",
      value: 22,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    {
      id: "active",
      label: "Active Spaces",
      value: 3132,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    {
      id: "members",
      label: "Total members",
      value: 2102,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    {
      id: "posts",
      label: "Total Posts",
      value: 3132,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
  ],
  activity: [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ].map((label, i) => ({
    label,
    replies:
      [4800, 5500, 5800, 5000, 6600, 7000, 6500, 8100, 9000, 7900, 9300, 10500][
        i
      ] ?? 0,
    posts:
      [2700, 3200, 3600, 3100, 4200, 4600, 4200, 5400, 5900, 5000, 6100, 7200][
        i
      ] ?? 0,
  })),
  mostActive: [
    { name: "Wealth Building", memberCount: 424, newPosts: 12, hours: 2 },
    { name: "Financial Freedom", memberCount: 389, newPosts: 5, hours: 0.5 },
    {
      name: "Investment Strategies",
      memberCount: 512,
      newPosts: 18,
      hours: 24,
    },
    { name: "Real Estate Insights", memberCount: 276, newPosts: 9, hours: 3 },
    {
      name: "Passive Income Ideas",
      memberCount: 334,
      newPosts: 7,
      hours: 0.75,
    },
  ].map((s, i) => ({
    id: `space-${i + 1}`,
    name: s.name,
    coverUrl: SPACE_COVER,
    memberCount: s.memberCount,
    newPosts: s.newPosts,
    lastActivityAt: ago(s.hours),
  })),
  recent: [
    {
      actorName: "Aisha Aminu",
      action: "created a new post in",
      space: "Wealth Building",
      excerpt: "Great insights from today’s session, really valuable",
      min: 2,
    },
    {
      actorName: "Carlos Medina",
      action: "shared an update on",
      space: "Financial Freedom",
      excerpt: "The market shows promising growth potential this quarter",
      min: 5,
    },
    {
      actorName: "Nina Patel",
      action: "joined",
      space: "Investment Strategies",
      excerpt: "The market shows promising growth potential this quarter",
      min: 5,
    },
    {
      actorName: "Nina Patel",
      action: "created a new post in",
      space: "Real Estate Insights",
      excerpt: "The market shows promising growth potential this quarter",
      min: 5,
    },
    {
      actorName: "Nina Patel",
      action: "created a new post in",
      space: "Passive Income Ideas",
      excerpt: "The market shows promising growth potential this quarter",
      min: 5,
    },
  ].map((a, i) => ({
    id: `act-${i + 1}`,
    actorName: a.actorName,
    action: a.action,
    space: { id: `space-${i + 1}`, name: a.space },
    excerpt: a.excerpt,
    at: new Date(NOW - a.min * 60_000).toISOString(),
  })),
};

export const ADMIN_AUTHOR = {
  id: CURRENT_ADMIN.id,
  name: CURRENT_ADMIN.name,
  role: "moderator" as const,
};
