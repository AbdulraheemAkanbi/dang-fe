import { memberStore } from "@/features/members/data/mock";
import type { ContentAccess, ContentItem, ContentType, MemberTier, RemoveReason, Reply, ReplyAuthor, TierViews, TimeZoneMode } from "../types";

const HOUR = 3_600_000;
const MIN = 60_000;
// Seed times on the hour so the table reads "12 Oct 2026, 6:00 PM".
const NOW = Math.floor(Date.now() / HOUR) * HOUR;
const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

/** Today at 6:00 AM in Lagos (UTC+1), or yesterday's if it is not 6 AM yet. */
const TODAY_SIX = (() => {
  const lagos = new Date(Date.now() + HOUR);
  const six = Date.UTC(lagos.getUTCFullYear(), lagos.getUTCMonth(), lagos.getUTCDate(), 6) - HOUR;
  return six > Date.now() ? six - 24 * HOUR : six;
})();

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FOUNDER = "Ifedayo";
export const FOUNDER_NAME = "Ifedayo Agoro";
export const FOUNDER_AVATAR = "/images/signin-image-12.jpg";
export const DANG_AUTHOR: ReplyAuthor = { id: "dang", name: FOUNDER_NAME, avatarUrl: FOUNDER_AVATAR };

/** Members who can open content at each access level. */
export const AUDIENCE: Record<ContentAccess, number> = {
  everyone: 2102,
  boss: 486,
  leader: 818,
  inner: 64,
};

/** Tier sizes, used for "Who watched it". */
export const TIER_SIZE: Record<MemberTier, number> = { baby: 1412, boss: 1240, leader: 818 };
export const TIER_LABEL: Record<MemberTier, string> = { baby: "Dang Baby", boss: "Dang Boss", leader: "Dang Leader" };

export const ACCESS_LABEL: Record<ContentAccess, string> = {
  everyone: "Everyone with a membership",
  boss: "DANG Boss",
  leader: "DANG Leader",
  inner: "Inner Circle",
};
/** Short label for tabs and chips. */
export const ACCESS_SHORT: Record<ContentAccess, string> = {
  everyone: "Everyone",
  boss: "DANG Boss",
  leader: "DANG Leader",
  inner: "Inner Circle",
};
export const ACCESS_ORDER: readonly ContentAccess[] = ["everyone", "boss", "leader", "inner"];

export const GROUPS = ["Business", "Wellness", "Faith", "Health", "Motherhood", "Money"] as const;
export const SERIES = ["Morning reflections", "Evening reflections", "Founder stories", "Money talks"] as const;

/** Group pill colours (text on tint). */
export const GROUP_STYLE: Record<string, string> = {
  Business: "bg-[#eef0fd] text-[#5b5fd6]",
  Wellness: "bg-[#e6f4f0] text-[#2f8a74]",
  Faith: "bg-[#fdf3e3] text-[#b7791f]",
  Health: "bg-[#fdeeea] text-[#d9534a]",
  Motherhood: "bg-[#fcebf4] text-[#c2408a]",
  Money: "bg-[#eaf4fb] text-[#2b7bb9]",
};

export const TYPE_LABEL: Record<ContentType, string> = { video: "Video", audio: "Audio", read: "Read" };
export const TYPE_UNIT: Record<ContentType, string> = { video: "watch", audio: "listen", read: "read" };

export const TIMEZONE_OPTIONS: ReadonlyArray<{ value: TimeZoneMode; label: string; description: string }> = [
  { value: "local", label: "Each member’s local time", description: "6:00 AM wherever they are" },
  { value: "wat", label: "One time everywhere", description: "6:00 AM WAT for all members" },
  { value: "lagos", label: "Lagos only", description: "WAT • UTC+1" },
  { value: "london", label: "London only", description: "GMT • UTC+0" },
];

const SEED: ReadonlyArray<readonly [ContentType, string, number, string, string | undefined, string]> = [
  ["read", "Morning reflection: on rest", 4, "Wellness", "Morning reflections", "You are allowed to stop before you are finished. Rest is not the reward at the end of the work, it is part of the work. The women I know who have lasted longest in business are not the ones who pushed hardest, they are the ones who learned when to put it down."],
  ["video", "What I wish I knew before starting DANG Lifestyle", 8, "Business", "Founder stories", "Eight minutes on the three things that cost me the most money in year one. Mostly it was impatience."],
  ["audio", "Building a business while raising small children", 22, "Motherhood", "Founder stories", "This one is honest. There is no system, there is only the week you are in."],
  ["video", "The money conversation nobody is having", 14, "Money", "Money talks", "Why we price like we are apologising, and how to stop."],
  ["read", "Evening reflection: what you carried today", 3, "Faith", "Evening reflections", "Put down what was never yours to carry. Pick up the rest again in the morning."],
  ["audio", "How I priced my first product", 17, "Business", "Money talks", "The spreadsheet, the guess, and the number I finally charged."],
  ["video", "Founding members, thank you", 6, "Business", undefined, "A short thank you to the women who were here before there was anything to be here for."],
  ["read", "Things I would tell my 25 year old self", 5, "Health", undefined, "Drink the water. Book the scan. Say the thing you are scared to say."],
  ["video", "Saying no without guilt", 9, "Wellness", undefined, "No is a full sentence, but here are a few kinder ones."],
  ["audio", "Hiring your first assistant", 19, "Business", "Founder stories", "What to hand over first, and what to keep for a while longer."],
  ["read", "A letter on starting again", 6, "Faith", undefined, "Starting again is not starting over. You are bringing everything you learned."],
  ["video", "Inside the DANG studio", 11, "Business", "Founder stories", "A walk around the room where most of this gets made."],
  ["audio", "Pricing services in naira and dollars", 24, "Money", "Money talks", "Two currencies, one business. How I think about it."],
  ["read", "What a slow week taught me", 4, "Wellness", "Morning reflections", "Nothing went to plan and somehow everything was fine."],
];

function tierViews(views: number, access: ContentAccess): TierViews[] {
  const all: MemberTier[] = ["baby", "boss", "leader"];
  const tiers = all.filter((t) => access === "everyone" || (access === "boss" ? t !== "baby" : t === "leader"));
  const share: Record<MemberTier, number> = { baby: 0.46, boss: 0.37, leader: 0.17 };
  return tiers.map((tier) => ({
    tier,
    total: TIER_SIZE[tier],
    viewed: Math.min(TIER_SIZE[tier], Math.round(views * (tiers.length === 1 ? 0.8 : share[tier]))),
  }));
}

// 38 for everyone, 11 DANG Boss, 6 DANG Leader, 2 Inner Circle.
const BOSS = new Set([2, 5, 11, 16, 19, 25, 29, 35, 38, 44, 52]);
const LEADER = new Set([3, 13, 17, 23, 31, 47]);
const INNER = new Set([9, 40]);
const accessOf = (i: number): ContentAccess => (BOSS.has(i) ? "boss" : LEADER.has(i) ? "leader" : INNER.has(i) ? "inner" : "everyone");

/** 57 items: 48 published, 6 scheduled, 3 drafts — newest first. */
function seed(): ContentItem[] {
  const items: ContentItem[] = [];
  let k = 0; // published so far
  for (let i = 0; i < 57; i += 1) {
    const [type, baseTitle, minutes, group, series, blurb] = SEED[i % SEED.length]!;
    const round = Math.floor(i / SEED.length);
    const title = round ? `${baseTitle} (part ${round + 1})` : baseTitle;
    const status = i === 7 || i === 30 || i === 45 ? "draft" : [4, 5, 6, 20, 33, 50].includes(i) ? "scheduled" : "published";
    const access = accessOf(i);
    // One post every 2½ days, alternating 6 AM and 6 PM, so this month has 12.
    const publishedAt = status === "published" ? TODAY_SIX - k * 60 * HOUR : 0;
    const views = status === "published" ? Math.max(120, Math.round([1880, 2410, 940][k] ?? 2410 / (1 + k * 0.35))) : 0;
    const publishAt =
      status === "published"
        ? new Date(publishedAt).toISOString()
        : status === "scheduled"
          ? at(24 * (6 + items.filter((x) => x.status === "scheduled").length))
          : undefined;
    items.push({
      id: `c${i + 1}`,
      type,
      title,
      description: type === "read" ? "" : `<p>${blurb}</p>`,
      article: type === "read" ? `<p>${blurb}</p><p>${"There is a particular kind of tired that sleep does not fix. ".repeat(minutes * 6)}</p>` : "",
      videoUrl: type === "video" ? "https://youtu.be/8kL2pQn4xWc" : undefined,
      durationLabel: `${minutes} min ${TYPE_UNIT[type]}`,
      access,
      group,
      series,
      status,
      publishAt,
      timezone: "local",
      pinned: i === 0,
      push: true,
      newBadge: status === "published" && k < 3,
      views,
      viewsLast24h: status === "published" ? Math.round(views * 0.13) : 0,
      completion: status === "published" ? [64, 71, 58, 69, 62, 75, 55, 81][i % 8]! : 0,
      saved: Math.round(views * 0.076),
      likes: status === "published" ? ([482, 1204, 640][k] ?? Math.round(views * (0.22 + ((i * 7) % 10) / 40))) : 0,
      replies: 0, // set from the reply store below
      upgrades: status === "published" && access !== "everyone" ? 1 + ((i * 5) % 3) : 0,
      tierViews: tierViews(views, access),
      createdAt: new Date((publishedAt || NOW) - 48 * HOUR).toISOString(),
      updatedAt: at(-(i + 1)),
    });
    if (status === "published") k += 1;
  }
  return items;
}

export const contentStore: ContentItem[] = seed();

export const emptyTierViews = tierViews;

/* ---------- Replies ---------- */

const BODIES = [
  "Needed this today more than you know.",
  "Saving this one. Going to listen again on Sunday.",
  "The part about patience hit home.",
  "Thank you for being this honest with us.",
  "I shared this with my sister, she cried.",
  "Can you do a part two on this please?",
  "This is why I renewed my membership.",
  "Wrote down three things from this. Starting tomorrow.",
  "I didn’t know other people felt this way too.",
  "The bit at the end, wow.",
  "Listening on my commute every morning this week.",
  "My husband asked why I was nodding at my phone.",
  "Practical and kind. Thank you.",
  "Exactly what I needed before my meeting.",
  "Please talk more about pricing, it’s where I get stuck.",
  "Felt seen.",
];

const SPAM: ReadonlyArray<readonly [string, string]> = [
  ["Buy real followers, DM me for the price list", "Spam"],
  ["Click the link in my bio for a free iPhone", "Spam"],
  ["Send me your account number, I have a grant for you", "Scam"],
  ["This is rubbish and so are all of you", "Harassment"],
  ["Earn ₦500k a week from home, message me now", "Spam"],
  ["Who even listens to this nonsense", "Harassment"],
];

/** Inner Circle members are a small set of Leaders; everyone else replies from her plan. */
const tierOf = (planId: string, i: number): ContentAccess =>
  planId === "leader" ? (i % 5 === 0 ? "inner" : "leader") : planId === "boss" ? "boss" : "everyone";

const authorOf = (i: number): ReplyAuthor => {
  const m = memberStore[i % memberStore.length]!;
  return { id: m.id, name: m.name, avatarUrl: m.avatarUrl, tier: tierOf(m.plan, i) };
};

const byName = (name: string, tier: ContentAccess): ReplyAuthor => {
  const m = memberStore.find((x) => x.name === name);
  return { id: m?.id ?? name, name, avatarUrl: m?.avatarUrl, tier };
};

/** Warnings each member already has, by member id. Removing with "Warn her as well" adds one. */
export const warningStore = new Map<string, number>();
/** A third warning suspends. */
export const WARNINGS_TO_SUSPEND = 3;

export const REMOVE_REASON_LABEL: Record<RemoveReason, string> = {
  spam: "Spam or self promotion",
  harassment: "Unkind or harassing",
  scam: "Scam or asking for money",
  off_topic: "Off topic",
  privacy: "Shares someone’s private details",
  other: "Something else",
};

/** Replies per content id, newest first. */
export const replyStore = new Map<string, Reply[]>();

(() => {
  const rand = mulberry32(20261109);
  const published = contentStore.filter((c) => c.status === "published");
  let spam = 0;
  published.forEach((c, k) => {
    const count = k === 0 ? 36 : k === 1 ? 118 : k === 2 ? 74 : Math.max(4, Math.round(c.views * 0.02));
    const start = new Date(c.publishAt!).getTime();
    const end = Math.min(Date.now() - 5 * MIN, start + 6 * 24 * HOUR);
    const list: Reply[] = Array.from({ length: count }, (_, j) => {
      const author = authorOf(Math.floor(rand() * 64));
      const isSpam = k > 0 && k < 7 && j === 2 + k && spam < 6;
      if (isSpam) spam += 1;
      const [body, reason] = isSpam ? SPAM[spam - 1]! : [BODIES[Math.floor(rand() * BODIES.length)]!, undefined];
      return {
        id: `r-${c.id}-${j}`,
        contentId: c.id,
        author,
        body,
        createdAt: new Date(start + Math.max(0, end - start) * Math.pow(rand(), 0.6)).toISOString(),
        likes: isSpam ? 0 : Math.floor(rand() * 60),
        reported: isSpam,
        reportReason: reason,
        reportCount: isSpam ? 1 : undefined,
        responses: [],
      };
    });
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (k === 0) {
      // The design's replies on today's reflection: 36 replies, 14 Boss / 12 Everyone / 7 Leader / 3 Inner Circle.
      const fixed: ReadonlyArray<readonly [ReplyAuthor, number, string, number, boolean]> = [
        [byName("Kemi Adeyemi", "boss"), 12, "Reading this at 6am with a baby on my chest. Needed it today more than I can say.", 42, false],
        [byName("Angela Obi", "everyone"), 28, "I keep treating rest like something I have to earn. Working on it.", 18, false],
        [byName("Nkechi Eze", "everyone"), 60, "Why is this app always reading my mind", 96, false],
        [byName("Zainab Bello", "everyone"), 120, "Buy real followers, DM me for the price list", 0, true],
        [byName("Simi Balogun", "leader"), 180, "Sending this to my sister who has not taken a day off since January.", 31, false],
      ];
      list.forEach((r) => (r.reported = false));
      fixed.forEach(([author, minsAgo, body, likes, reported], j) => {
        Object.assign(list[j]!, {
          author,
          body,
          likes,
          reported,
          reportReason: reported ? "Spam" : undefined,
          reportCount: reported ? 2 : undefined,
          createdAt: new Date(Math.max(start, Date.now() - minsAgo * MIN)).toISOString(),
        });
      });
      // The rest make up the tier split: 13 Boss, 9 Everyone, 6 Leader, 3 Inner Circle.
      const rest: ContentAccess[] = [...Array(13).fill("boss"), ...Array(9).fill("everyone"), ...Array(6).fill("leader"), ...Array(3).fill("inner")];
      list.slice(fixed.length).forEach((r, j) => {
        r.author = { ...r.author, tier: rest[(j * 7) % rest.length] ?? "everyone" };
        if (new Date(r.createdAt).getTime() > Date.now() - 3 * HOUR) r.createdAt = new Date(Date.now() - (3 * HOUR + (j + 1) * 7 * MIN)).toISOString();
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const kemi = list[0]!;
      kemi.responses = [
        { id: `r-${c.id}-kemi-dang`, contentId: c.id, author: DANG_AUTHOR, body: "Thank you for saying it out loud. That is exactly the point of the piece.", createdAt: new Date(Date.now() - 8 * MIN).toISOString(), likes: 12, reported: false, responses: [] },
        { id: `r-${c.id}-kemi-angela`, contentId: c.id, author: byName("Angela Obi", "everyone"), body: "Agreed. I read it twice.", createdAt: new Date(Date.now() - 4 * MIN).toISOString(), likes: 3, reported: false, responses: [] },
      ];
      const zainab = fixed[3]![0];
      warningStore.set(zainab.id, 1);
    }
    replyStore.set(c.id, list);
    c.replies = list.length;
  });
})();
