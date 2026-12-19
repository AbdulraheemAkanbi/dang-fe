import type { DropFilters, DropInput, DropStatus, FeedbackFilters, TesterFilters } from "@/features/lifestyle/types";
import { http } from "./core/http-client";
import { uploadsService } from "./uploads.service";
import {
  dropCategoriesSchema,
  dropListSchema,
  dropSchema,
  feedbackListSchema,
  feedbackSchema,
  lifestyleStatsSchema,
  testerListSchema,
  testerSchema,
} from "./contracts/lifestyle.contract";

const enc = encodeURIComponent;
const base = "/admin/lifestyle";
const minor = (major: number | null) => (major === null ? undefined : Math.round(major * 100));

async function dropBody(v: DropInput) {
  const imageUploadId = v.image ? await uploadsService.upload(v.image, "DROP_IMAGE") : undefined;
  return {
    title: v.title.trim(),
    description: v.description.trim(),
    ...(imageUploadId ? { imageUploadId } : {}),
    ...(v.price !== null ? { priceMinorUnits: minor(v.price), currency: "NGN" } : {}),
    ...(v.compareAtPrice !== null ? { compareAtPriceMinorUnits: minor(v.compareAtPrice) } : {}),
    ...(v.category.trim() ? { category: v.category.trim() } : {}),
    contents: v.contents.map((c) => c.trim()).filter(Boolean),
    minTier: v.minTier,
    productUrl: v.shopUrl.trim(),
    publishAt: v.publishedAt,
    earlyAccessHours: v.earlyAccessHours,
  };
}

/** DANG Lifestyle admin: product drops, the tester programme and tester feedback. */
export const lifestyleService = {
  stats(signal?: AbortSignal) {
    return http.get(`${base}/overview`, { signal, schema: lifestyleStatsSchema });
  },

  /* ---------- Drops ---------- */

  drops(f: DropFilters, signal?: AbortSignal) {
    return http.get(`${base}/drops`, {
      signal,
      schema: dropListSchema,
      query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, tab: f.status || "all", category: f.category || undefined },
    });
  },

  dropCategories(signal?: AbortSignal) {
    return http.get(`${base}/drops/categories`, { signal, schema: dropCategoriesSchema });
  },

  drop(id: string, signal?: AbortSignal) {
    return http.get(`${base}/drops/${enc(id)}`, { signal, schema: dropSchema });
  },

  /** Saves a draft, or publishes (the member announcement goes out at the publish time). */
  async createDrop(v: DropInput) {
    return http.post(`${base}/drops`, { body: { ...(await dropBody(v)), publish: v.publish, announce: true }, schema: dropSchema });
  },

  /** PATCH, then publish when a draft is saved with Publish. */
  async updateDrop(id: string, v: DropInput, status: DropStatus) {
    const wasDraft = status === "draft";
    const body = await dropBody(v);
    // Once live, a drop's publish time can't change.
    if (status === "active" || status === "expired") delete (body as Partial<typeof body>).publishAt;
    const saved = await http.patch(`${base}/drops/${enc(id)}`, { body, schema: dropSchema });
    if (wasDraft && v.publish) return lifestyleService.publishDrop(id);
    return saved;
  },

  publishDrop(id: string, announce = true) {
    return http.post(`${base}/drops/${enc(id)}/publish`, { body: { announce }, schema: dropSchema });
  },

  /** Back to draft; an announcement that hasn't gone out is withdrawn. */
  unpublishDrop(id: string) {
    return http.post(`${base}/drops/${enc(id)}/unpublish`, { schema: dropSchema });
  },

  deleteDrop(id: string) {
    return http.delete(`${base}/drops/${enc(id)}`);
  },

  /* ---------- Testers ---------- */

  testers(f: TesterFilters, signal?: AbortSignal) {
    return http.get(`${base}/testers`, {
      signal,
      schema: testerListSchema,
      query: {
        page: f.page,
        pageSize: f.pageSize,
        q: f.search.trim() || undefined,
        status: f.status ? f.status.toUpperCase() : undefined,
        interest: f.interest || undefined,
        skinType: f.skinType || undefined,
      },
    });
  },

  tester(id: string, signal?: AbortSignal) {
    return http.get(`${base}/testers/${enc(id)}`, { signal, schema: testerSchema });
  },

  /** Selected testers are told in the app. */
  reviewTester(id: string, status: "selected" | "rejected") {
    return http.post(`${base}/testers/${enc(id)}/review`, { body: { status: status.toUpperCase() }, schema: testerSchema });
  },

  /* ---------- Feedback ---------- */

  feedback(f: FeedbackFilters, signal?: AbortSignal) {
    return http.get(`${base}/feedback`, {
      signal,
      schema: feedbackListSchema,
      query: {
        page: f.page,
        pageSize: f.pageSize,
        q: f.search.trim() || undefined,
        wouldBuy: f.wouldBuy ? f.wouldBuy.toUpperCase() : undefined,
        rating: f.rating ? Number(f.rating) : undefined,
      },
    });
  },

  feedbackItem(id: string, signal?: AbortSignal) {
    return http.get(`${base}/feedback/${enc(id)}`, { signal, schema: feedbackSchema });
  },

  /** Show or hide the feedback as a tester quote on its drop. */
  setFeatured(id: string, featured: boolean) {
    return http.patch(`${base}/feedback/${enc(id)}/featured`, { body: { featured }, schema: feedbackSchema });
  },
};
