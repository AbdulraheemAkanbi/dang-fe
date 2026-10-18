import type { Drop, Feedback, LifestyleStats, ProductInterest, SkinType, Tester, TesterStatus, WouldBuy } from "../types";

const HOUR = 3_600_000;
const iso = (y: number, m: number, d: number, h = 18) => new Date(Date.UTC(y, m - 1, d, h - 1)).toISOString();

function drop(
  id: string,
  title: string,
  description: string,
  price: number | null,
  publishedAt: string,
  earlyAccessHours: number,
  slug: string,
  status: Drop["status"]
): Drop {
  return {
    id,
    title,
    description,
    price,
    publishedAt,
    earlyAccessHours,
    expiresAt: new Date(new Date(publishedAt).getTime() + earlyAccessHours * HOUR).toISOString(),
    shopUrl: `https://shop.danglifestyle.com/${slug}`,
    status,
    ...(productImage(title) ? { imageUrl: productImage(title) } : {}),
  };
}

/** Product shots in /public/images. Hair oil has none yet, so it keeps the placeholder tile. */
const PRODUCT_IMAGES: [RegExp, string][] = [
  [/serum/i, "/images/glow-serum.jpg"],
  [/butter/i, "/images/bodu-butter-product.jpg"],
  [/oud|parfum/i, "/images/oud-parfum-product.jpg"],
];

function productImage(title: string): string | undefined {
  return PRODUCT_IMAGES.find(([re]) => re.test(title))?.[1];
}

const SERUM = "A lightweight vitamin C serum for brighter, even-toned skin.";
const BUTTER = "Rich shea and cocoa body butter for all-day moisture.";
const OUD = "Warm oud and amber eau de parfum, exclusive to members.";
const HAIR = "Cold-pressed oil blend that strengthens edges and softens curls.";

export const dropStore: Drop[] = [
  drop("d1", "Glow Serum early access", SERUM, 18500, iso(2026, 10, 8), 96, "glow-serum", "active"),
  drop("d2", "Body Butter freebie", BUTTER, null, iso(2026, 10, 10), 48, "body-butter", "active"),
  drop("d3", "Glow Serum restock", SERUM, 18500, iso(2026, 10, 14), 72, "glow-serum", "active"),
  drop("d4", "Body Butter bundle", BUTTER, 12000, iso(2026, 10, 15), 48, "body-butter-bundle", "active"),
  drop("d5", "Oud Parfum — 20% off", OUD, 45000, iso(2026, 9, 12), 48, "oud-parfum", "expired"),
  drop("d6", "Body Butter freebie (Sept)", BUTTER, null, iso(2026, 9, 5), 24, "body-butter", "expired"),
  drop("d7", "Oud Parfum launch", OUD, 56000, iso(2026, 8, 28), 72, "oud-parfum", "expired"),
  drop("d8", "Hair Oil early access", HAIR, 9500, iso(2026, 10, 30), 48, "hair-oil", "draft"),
  drop("d9", "Hair Oil travel size", HAIR, 4500, iso(2026, 11, 6), 24, "hair-oil-mini", "draft"),
  drop("d10", "Body Butter holiday set", BUTTER, 22000, iso(2026, 11, 20), 96, "body-butter-set", "draft"),
  ...Array.from({ length: 14 }, (_, i) =>
    drop(`d${11 + i}`, `Archive drop ${i + 1}`, SERUM, 15000, iso(2026, 1 + (i % 7), 3 + i), 48, `archive-${i + 1}`, "expired")
  ),
];

const NAMES = [
  ["Kemi Adebayo", "kemiade"],
  ["Olayinka Ademola", "olaade"],
  ["Zainab Musa", "zainabm"],
  ["Nkechi Okonkwo", "nkech_"],
  ["Amaka Nwosu", "amakajoy"],
  ["Tolu Bakare", "tolub"],
  ["Ifeoma Obi", "ifeobi"],
  ["Halima Sani", "halimas"],
  ["Bimpe Coker", "bimpec"],
  ["Ngozi Eze", "ngozie"],
] as const;

const AVATARS = [
  "/images/signin-image-12.jpg",
  "/images/signin-image-13.jpg",
  "/images/signin-image-3.png",
  "/images/signin-image-6.png",
  "/images/signin-image-14.png",
  "/images/signin-image-16.png",
];

const INTEREST_SETS: ProductInterest[][] = [["Skincare", "Hair"], ["Skincare"], ["Body", "Fragrance"], ["Hair"], ["Skincare", "Body"]];
const SKIN: SkinType[] = ["Oily", "Oily", "Sensitive", "Dry", "Combination", "Normal"];
const STATUS: TesterStatus[] = ["pending", "selected", "selected", "rejected", "pending", "selected", "pending"];
const ADDRESSES = [
  "12 Admiralty Way, Lekki Phase 1, Lagos, Nigeria",
  "4 Aminu Kano Crescent, Wuse 2, Abuja, Nigeria",
  "27 Awolowo Road, Ikoyi, Lagos, Nigeria",
  "9 Trans-Amadi Road, Port Harcourt, Nigeria",
];

export const testerStore: Tester[] = Array.from({ length: 58 }, (_, i) => {
  const [name, username] = NAMES[i % NAMES.length] ?? NAMES[0];
  return {
    id: `t${i + 1}`,
    name,
    username,
    avatarUrl: AVATARS[i % AVATARS.length],
    interests: INTEREST_SETS[i % INTEREST_SETS.length] ?? ["Skincare"],
    skinType: SKIN[i % SKIN.length] ?? "Normal",
    appliedAt: iso(2026, 10, 1 + (i % 17), 9 + (i % 8)),
    status: STATUS[i % STATUS.length] ?? "pending",
    deliveryAddress: ADDRESSES[i % ADDRESSES.length] ?? ADDRESSES[0]!,
  };
});

const COMMENTS = [
  "Absorbed quickly and my skin felt softer after a week. Would happily pay for it. The texture is light and I didn't get any irritation.",
  "Nice scent but it felt a little sticky in the Lagos heat. I'd buy it for harmattan season.",
  "Didn't notice much difference after two weeks, and it broke me out slightly around my chin.",
  "My edges are fuller and the oil doesn't weigh my curls down. Already told my sisters about it.",
];
const BUY: WouldBuy[] = ["maybe", "yes", "maybe", "no", "maybe", "yes", "yes", "no", "yes", "no"];
const PRODUCTS: [string, ProductInterest][] = [
  ["Vitamin C Serum", "Skincare"],
  ["Vitamin C Serum", "Skincare"],
  ["Shea Body Butter", "Body"],
  ["Edge Growth Oil", "Hair"],
];

export const feedbackStore: Feedback[] = Array.from({ length: 42 }, (_, i) => {
  const [name, username] = NAMES[(i + 2) % NAMES.length] ?? NAMES[0];
  const [product, productCategory] = PRODUCTS[i % PRODUCTS.length] ?? PRODUCTS[0]!;
  const wouldBuy = BUY[i % BUY.length] ?? "maybe";
  return {
    id: `f${i + 1}`,
    name,
    username,
    avatarUrl: AVATARS[(i + 1) % AVATARS.length],
    product,
    productCategory,
    rating: wouldBuy === "no" ? 3 + (i % 2) : i % 3 === 0 ? 4 : 5,
    wouldBuy,
    comment: COMMENTS[i % COMMENTS.length] ?? COMMENTS[0]!,
    submittedAt: iso(2026, 10, 1 + (i % 16), 10 + (i % 9)),
  };
});

export const statsMock: Omit<LifestyleStats, "activeDrops" | "pendingApplications" | "activeTesters"> = {
  feedbackRate: { value: 61, trend: { changePercent: 8.4, periodLabel: "vs last month" } },
};
