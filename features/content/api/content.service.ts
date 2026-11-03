import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { AUDIENCE, contentStore, emptyTierViews } from "../data/mock";
import type {
  ContentAccess,
  ContentFilters,
  ContentInput,
  ContentItem,
  ContentList,
  ContentStats,
  ContentStatus,
  PublishMode,
} from "../types";

const delay = (ms = 300): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const STATUS_ORDER: Record<ContentStatus, number> = { published: 0, scheduled: 1, draft: 2 };

/** Published newest first, then scheduled soonest first, then drafts by last edit. */
function compare(a: ContentItem, b: ContentItem): number {
  if (a.status !== b.status) return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
  if (a.status === "published") return (b.publishAt ?? "").localeCompare(a.publishAt ?? "");
  if (a.status === "scheduled") return (a.publishAt ?? "").localeCompare(b.publishAt ?? "");
  return b.updatedAt.localeCompare(a.updatedAt);
}

function find(id: string): ContentItem {
  const item = contentStore.find((c) => c.id === id);
  if (!item) throw new ApiError(404, "Content not found");
  return item;
}

/** Scheduled items whose time has come go live (the backend does this with a job). */
function promoteDue(now = Date.now()) {
  for (const c of contentStore)
    if (c.status === "scheduled" && c.publishAt && new Date(c.publishAt).getTime() <= now) c.status = "published";
}

const count = <K extends string>(items: ContentItem[], key: (c: ContentItem) => K, keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, items.filter((c) => key(c) === k).length])) as Record<K, number>;

export const contentService = {
  async getStats(): Promise<ContentStats> {
    if (!isMockMode) return apiRequest<ContentStats>("/content/stats");
    await delay(200);
    promoteDue();
    const published = contentStore.filter((c) => c.status === "published");
    const monthAgo = Date.now() - 30 * 86_400_000;
    const weekAhead = Date.now() + 7 * 86_400_000;
    const scheduled = contentStore.filter((c) => c.status === "scheduled");
    return {
      published: published.length,
      publishedChange: published.filter((c) => new Date(c.publishAt ?? 0).getTime() >= monthAgo).length,
      scheduled: scheduled.length,
      queuedThisWeek: scheduled.filter((c) => new Date(c.publishAt ?? 0).getTime() <= weekAhead).length,
      viewsThisMonth: 18_420 + published.reduce((s, c) => s + (c.views > 2410 ? c.views - 2410 : 0), 0),
      viewsChange: 12,
      avgCompletion: published.length
        ? Math.round(published.reduce((s, c) => s + c.completion, 0) / published.length)
        : 0,
      completionChange: 5,
    };
  },

  async list(f: ContentFilters): Promise<ContentList> {
    if (!isMockMode) return apiRequest<ContentList>("/content", { query: { ...f } });
    await delay(250);
    promoteDue();
    const q = f.search.trim().toLowerCase();
    const searched = contentStore.filter((c) => !q || c.title.toLowerCase().includes(q));
    // Each filter's counts respect the other filters, so the numbers match what you'd get.
    const byType = searched.filter((c) => f.access === "all" || c.access === f.access);
    const byAccess = searched.filter((c) => f.type === "all" || c.type === f.type);
    const byStatus = byType.filter((c) => f.type === "all" || c.type === f.type);
    const rows = byStatus
      .filter((c) => f.status === "all" || c.status === f.status)
      .sort(compare);
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    const statusCounts = count(byStatus, (c) => c.status, ["published", "scheduled", "draft"] as const);
    const statusFiltered = (xs: ContentItem[]) => xs.filter((c) => f.status === "all" || c.status === f.status);
    const typeCounts = count(statusFiltered(byType), (c) => c.type, ["video", "audio", "read"] as const);
    return {
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      statusCounts: { ...statusCounts, all: byStatus.length },
      typeCounts: { ...typeCounts, all: statusFiltered(byType).length },
      accessCounts: count(statusFiltered(byAccess), (c) => c.access, ["everyone", "baby", "boss", "leader"] as const),
    };
  },

  async get(id: string): Promise<ContentItem> {
    if (!isMockMode) return apiRequest<ContentItem>(`/content/${id}`);
    await delay(200);
    promoteDue();
    return { ...find(id) };
  },

  /** Creates or updates a draft without changing its status. */
  async save(id: string | null, input: ContentInput): Promise<ContentItem> {
    if (!isMockMode)
      return apiRequest<ContentItem>(id ? `/content/${id}` : "/content", { method: id ? "PATCH" : "POST", body: input });
    await delay(400);
    const now = new Date().toISOString();
    if (id) {
      const item = find(id);
      Object.assign(item, input, { updatedAt: now, tierViews: item.views ? item.tierViews : emptyTierViews(0, input.access) });
      return { ...item };
    }
    const item: ContentItem = {
      ...input,
      id: createId(),
      status: "draft",
      views: 0,
      viewsLast24h: 0,
      completion: 0,
      saved: 0,
      replies: 0,
      tierViews: emptyTierViews(0, input.access),
      createdAt: now,
      updatedAt: now,
    };
    contentStore.unshift(item);
    return { ...item };
  },

  async publish(id: string, mode: PublishMode): Promise<ContentItem> {
    if (!isMockMode)
      return apiRequest<ContentItem>(`/content/${id}/publish`, { method: "POST", body: mode });
    await delay(400);
    const item = find(id);
    if (mode.when === "schedule") {
      if (new Date(mode.at).getTime() <= Date.now()) throw new ApiError(422, "Pick a time in the future");
      item.status = "scheduled";
      item.publishAt = mode.at;
    } else {
      item.status = "published";
      item.publishAt = new Date().toISOString();
    }
    item.updatedAt = new Date().toISOString();
    return { ...item };
  },

  /** Back to drafts. Views and replies are kept. */
  async unpublish(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/content/${id}/unpublish`, { method: "POST" });
    await delay(350);
    const item = find(id);
    item.status = "draft";
    item.pinned = false;
    item.publishAt = undefined;
    item.updatedAt = new Date().toISOString();
  },

  async setPinned(id: string, pinned: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/content/${id}`, { method: "PATCH", body: { pinned } });
    await delay(250);
    // Only one item sits at the top of Dang Hub.
    if (pinned) contentStore.forEach((c) => (c.pinned = false));
    find(id).pinned = pinned;
  },

  async duplicate(id: string): Promise<ContentItem> {
    if (!isMockMode) return apiRequest<ContentItem>(`/content/${id}/duplicate`, { method: "POST" });
    await delay(350);
    const src = find(id);
    const now = new Date().toISOString();
    const copy: ContentItem = {
      ...src,
      id: createId(),
      title: `${src.title} (copy)`,
      status: "draft",
      publishAt: undefined,
      pinned: false,
      views: 0,
      viewsLast24h: 0,
      completion: 0,
      saved: 0,
      replies: 0,
      tierViews: emptyTierViews(0, src.access),
      createdAt: now,
      updatedAt: now,
    };
    contentStore.unshift(copy);
    return copy;
  },

  async remove(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/content/${id}`, { method: "DELETE" });
    await delay(350);
    const i = contentStore.findIndex((c) => c.id === id);
    if (i < 0) throw new ApiError(404, "Content not found");
    contentStore.splice(i, 1);
  },
};

export const audienceFor = (access: ContentAccess) => AUDIENCE[access];
