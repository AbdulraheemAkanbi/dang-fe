import type { Paginated, Trend } from "@/types/common";

export type DropStatus = "active" | "expired" | "draft";

export interface Drop {
  id: string;
  title: string;
  description: string;
  /** Uploaded product shot; falls back to a tinted tile when absent. */
  imageUrl?: string;
  /** Displayed price in naira, when relevant. */
  price: number | null;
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
  imageUrl?: string;
  price: number | null;
  publishedAt: string;
  earlyAccessHours: number;
  shopUrl: string;
  status: "active" | "draft";
}

export type ProductInterest = "Skincare" | "Hair" | "Body" | "Fragrance";
export type SkinType = "Oily" | "Dry" | "Sensitive" | "Combination" | "Normal";
export type TesterStatus = "pending" | "selected" | "rejected";

export interface Tester {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  interests: ProductInterest[];
  skinType: SkinType;
  appliedAt: string;
  status: TesterStatus;
  deliveryAddress: string;
}

export type WouldBuy = "yes" | "no" | "maybe";

export interface Feedback {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  product: string;
  productCategory: ProductInterest;
  rating: number;
  wouldBuy: WouldBuy;
  comment: string;
  submittedAt: string;
}

export interface LifestyleStat {
  value: number;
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
}

export interface TesterFilters extends ListFilters {
  interest: ProductInterest | "";
  /** YYYY-MM-DD; matches the application day. */
  date: string;
  status: TesterStatus | "";
}

export interface FeedbackFilters extends ListFilters {
  interest: ProductInterest | "";
  date: string;
  wouldBuy: WouldBuy | "";
}

export type DropList = Paginated<Drop>;
export type TesterList = Paginated<Tester>;
export type FeedbackList = Paginated<Feedback>;
