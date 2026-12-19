import { z } from "zod";
import type {
  Drop,
  DropStatus,
  DropTier,
  Facet,
  Feedback,
  FeedbackList,
  LifestyleStat,
  LifestyleStats,
  Tester,
  TesterList,
  TesterStatus,
  WouldBuy,
} from "@/features/lifestyle/types";
import { at, body, bool, imageUrl, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * DANG Lifestyle admin (`/admin/lifestyle/*`). Swagger documents the request bodies but no
 * responses, so the parsers are tolerant and read the likely spellings. Money is minor units on the
 * API, major units here.
 */

const HOUR = 3_600_000;
const PERIOD = "vs start of month";
const lower = (v: string | undefined) => v?.toLowerCase();
const major = (minor: number | undefined) => (minor === undefined ? null : minor / 100);

/* ---------- Overview ---------- */

function stat(cards: unknown, ...keys: string[]): LifestyleStat {
  for (const k of keys) {
    const node = at(cards, k);
    if (node === undefined) continue;
    const value = num(cards, k) ?? 0;
    const previous = isObj(node) ? num(node, "previous") : undefined;
    // `change` is the absolute difference; `changePercent` is null when there's nothing to compare.
    let change = isObj(node) ? num(node, "changePercent") : undefined;
    if (change === undefined && previous !== undefined) change = previous === 0 ? (value > 0 ? 100 : 0) : ((value - previous) / previous) * 100;
    return { value, trend: { changePercent: Math.round((change ?? 0) * 10) / 10, periodLabel: PERIOD } };
  }
  return { value: 0, trend: { changePercent: 0, periodLabel: PERIOD } };
}

export const lifestyleStatsSchema = z.unknown().transform((v): LifestyleStats => {
  const o = body(v);
  const cards = isObj(o.cards) ? o.cards : o;
  const rate: LifestyleStat = stat(cards, "feedbackRatePercent", "feedbackRate");
  // Null until a selected tester exists.
  if (num(cards, "feedbackRatePercent", "feedbackRate") === undefined) rate.value = null;
  // The feedback rate's change is in points, not a percentage of itself.
  const node = at(cards, "feedbackRatePercent") ?? at(cards, "feedbackRate");
  if (isObj(node)) rate.trend.changePercent = num(node, "change") ?? 0;
  return {
    activeDrops: stat(cards, "activeAndUpcomingDrops", "activeDrops"),
    pendingApplications: stat(cards, "pendingTesterApplications", "pendingApplications"),
    activeTesters: stat(cards, "activeTesters"),
    feedbackRate: rate,
  };
});

/* ---------- Drops ---------- */

const TIERS: DropTier[] = ["FREE", "BABY", "BOSS", "LEADER", "INNER_CIRCLE"];

function dropStatus(o: unknown, publishedAt: string, expiresAt: string): DropStatus {
  const s = lower(str(o, "status", "state", "tab"));
  if (s === "draft" || bool(o, "isDraft") === true) return "draft";
  if (s === "upcoming" || s === "scheduled") return "upcoming";
  if (s === "expired" || s === "ended") return "expired";
  if (s === "active" || s === "live") return "active";
  // PUBLISHED or nothing: work it out from the times.
  if (s !== "published" && !str(o, "publishedAt")) return "draft";
  const now = Date.now();
  if (new Date(publishedAt).getTime() > now) return "upcoming";
  return new Date(expiresAt).getTime() < now ? "expired" : "active";
}

export function toDrop(v: unknown): Drop {
  const o = body(v);
  const publishedAt = str(o, "publishAt", "publishedAt", "startsAt", "liveAt") ?? new Date(0).toISOString();
  const earlyAccessHours = num(o, "earlyAccessHours") ?? 24;
  const expiresAt =
    str(o, "earlyAccessEndsAt", "expiresAt", "endsAt") ?? new Date(new Date(publishedAt).getTime() + earlyAccessHours * HOUR).toISOString();
  const tier = str(o, "minTier", "tier")?.toUpperCase() as DropTier | undefined;
  return {
    id: str(o, "id") ?? "",
    title: str(o, "title", "name") ?? "Untitled drop",
    description: str(o, "description") ?? "",
    imageUrl: imageUrl(o, "imageUrl", "image.url", "imageUpload.url"),
    price: major(num(o, "priceMinorUnits", "price.minorUnits")),
    compareAtPrice: major(num(o, "compareAtPriceMinorUnits", "compareAtPrice.minorUnits")),
    currency: str(o, "currency") === "USD" ? "USD" : "NGN",
    category: str(o, "category") ?? "",
    contents: rows(o, "contents").filter((x): x is string => typeof x === "string"),
    minTier: tier && TIERS.includes(tier) ? tier : "BABY",
    publishedAt,
    earlyAccessHours,
    expiresAt,
    shopUrl: str(o, "productUrl", "shopUrl", "url") ?? "",
    status: dropStatus(o, publishedAt, expiresAt),
  };
}

export const dropSchema = z.unknown().transform((v) => {
  const o = body(v);
  return toDrop(isObj(o.drop) ? o.drop : o);
});

export const dropListSchema = z.unknown().transform((v) => {
  const items = rows(v).map(toDrop);
  return { items, ...pageInfo(v, items.length) };
});

function facets(v: unknown): Facet[] {
  if (isObj(v)) return Object.entries(v).map(([value, count]) => ({ value, count: typeof count === "number" ? count : 0 }));
  return rows(v)
    .map((x) => (typeof x === "string" ? { value: x, count: 0 } : { value: str(x, "value", "name", "category", "key", "label") ?? "", count: num(x, "count", "total", "drops") ?? 0 }))
    .filter((f) => f.value);
}

export const dropCategoriesSchema = z.unknown().transform((v) => facets(isObj(v) && !Array.isArray(v) ? (at(v, "items") ?? at(v, "categories") ?? at(v, "data") ?? v) : v));

/* ---------- People ---------- */

function person(o: unknown) {
  const user = at(o, "user") ?? at(o, "member") ?? at(o, "author") ?? o;
  const username = str(user, "username", "handle") ?? "";
  return {
    name: str(user, "displayName", "name", "fullName") ?? (username || "Member"),
    username,
    avatarUrl: str(user, "avatarUrl", "avatar.url", "photoUrl"),
  };
}

/* ---------- Feedback ---------- */

const BUY: Record<string, WouldBuy> = { yes: "yes", no: "no", maybe: "maybe" };

export function toFeedback(v: unknown): Feedback {
  const o = body(v);
  return {
    id: str(o, "id") ?? "",
    ...person(o),
    product: str(o, "productName", "product", "drop.title") ?? "",
    productCategory: str(o, "drop.category", "category", "productCategory") ?? "",
    rating: num(o, "rating") ?? null,
    wouldBuy: BUY[lower(str(o, "wouldBuy")) ?? ""] ?? "maybe",
    comment: str(o, "comments", "comment", "body", "text") ?? "",
    submittedAt: str(o, "submittedAt", "createdAt") ?? new Date(0).toISOString(),
    featured: bool(o, "featured", "isFeatured") ?? false,
  };
}

export const feedbackSchema = z.unknown().transform((v) => {
  const o = body(v);
  return toFeedback(isObj(o.feedback) ? o.feedback : o);
});

export const feedbackListSchema = z.unknown().transform((v): FeedbackList => {
  const items = rows(v).map(toFeedback);
  return { items, ...pageInfo(v, items.length) };
});

/* ---------- Testers ---------- */

const TESTER: Record<string, TesterStatus> = { pending: "pending", selected: "selected", accepted: "selected", rejected: "rejected" };

export function toTester(v: unknown): Tester {
  const o = body(v);
  const feedback = at(o, "feedback");
  return {
    id: str(o, "id") ?? "",
    ...person(o),
    interests: rows(o, "interests").filter((x): x is string => typeof x === "string"),
    skinType: str(o, "skinType") ?? "",
    appliedAt: str(o, "appliedAt", "createdAt", "submittedAt") ?? new Date(0).toISOString(),
    status: TESTER[lower(str(o, "status")) ?? ""] ?? "pending",
    deliveryAddress: str(o, "deliveryAddress", "address") ?? "",
    motivation: str(o, "motivation", "reason") ?? "",
    dropTitle: str(o, "drop.title", "dropTitle") ?? "",
    feedback: Array.isArray(feedback) ? feedback.map(toFeedback) : isObj(feedback) ? [toFeedback(feedback)] : [],
  };
}

export const testerSchema = z.unknown().transform((v) => {
  const o = body(v);
  return toTester(isObj(o.application) ? o.application : isObj(o.tester) ? o.tester : o);
});

export const testerListSchema = z.unknown().transform((v): TesterList => {
  const items = rows(v).map(toTester);
  return {
    items,
    ...pageInfo(v, items.length),
    interests: facets(at(v, "facets.interests") ?? at(v, "interests") ?? at(v, "interestCounts")),
    skinTypes: facets(at(v, "facets.skinTypes") ?? at(v, "skinTypes") ?? at(v, "facets.skinType") ?? at(v, "skinTypeCounts")),
  };
});
