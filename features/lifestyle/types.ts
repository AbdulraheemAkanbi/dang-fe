import type { Currency, Paginated, Trend } from "@/types/common";

export type DropStatus = "active" | "upcoming" | "expired" | "draft";
export type DropTier = "FREE" | "BABY" | "BOSS" | "LEADER" | "INNER_CIRCLE";

export interface Drop {
  id: string;
  title: string;
  description: string;
  /** Uploaded product shot; falls back to a tinted tile when absent. */
  imageUrl?: string;
  /** Displayed price in major units (naira), when relevant. */
  price: number | null;
  /** Struck-through "was" price in major units. */
  compareAtPrice: number | null;
  currency: Currency;
  category: string;
  contents: string[];
  minTier: DropTier;
  publishedAt: string;
  earlyAccessHours: number;
  /** publishedAt + earlyAccessHours. */
  expiresAt: string;
  shopUrl: string;
  status: DropStatus;
}

export interface DropInput {
  title: string;
  description: string;
  /** A new image to upload as DROP_IMAGE; omitted keeps the current one. */
  image?: File | null;
  price: number | null;
  compareAtPrice: number | null;
  category: string;
  contents: string[];
  minTier: DropTier;
  publishedAt: string;
  earlyAccessHours: number;
  shopUrl: string;
  /** Publish on save (drafts stay drafts otherwise). */
  publish: boolean;
}

export type TesterStatus = "pending" | "selected" | "rejected";

export interface Tester {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  interests: string[];
  skinType: string;
  appliedAt: string;
  status: TesterStatus;
  deliveryAddress: string;
  motivation: string;
  dropTitle: string;
  /** Feedback this tester has sent, on the detail endpoint. */
  feedback: Feedback[];
}

export type WouldBuy = "yes" | "no" | "maybe";

export interface Feedback {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  product: string;
  productCategory: string;
  rating: number | null;
  wouldBuy: WouldBuy;
  comment: string;
  submittedAt: string;
  featured: boolean;
}

export interface LifestyleStat {
  /** Null when there is nothing to measure yet (the feedback rate before any tester). */
  value: number | null;
  trend: Trend;
}

export interface LifestyleStats {
  activeDrops: LifestyleStat;
  pendingApplications: LifestyleStat;
  activeTesters: LifestyleStat;
  /** Share of selected testers who have submitted feedback, 0–100. */
  feedbackRate: LifestyleStat;
}

export interface ListFilters {
  search: string;
  page: number;
  pageSize: 10 | 20 | 50;
}

export interface DropFilters extends ListFilters {
  status: DropStatus | "";
  category: string;
}

export interface TesterFilters extends ListFilters {
  interest: string;
  skinType: string;
  status: TesterStatus | "";
}

export interface FeedbackFilters extends ListFilters {
  rating: string;
  wouldBuy: WouldBuy | "";
}

export interface Facet {
  value: string;
  count: number;
}

export type DropList = Paginated<Drop>;
export interface TesterList extends Paginated<Tester> {
  interests: Facet[];
  skinTypes: Facet[];
}
export type FeedbackList = Paginated<Feedback>;
