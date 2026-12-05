import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { logStore, ME_ID, nextLogId } from "@/features/moderation/data/mock";
import {
  AUDIENCE,
  contentStore,
  DANG_AUTHOR,
  emptyTierViews,
  GROUPS,
  REMOVE_REASON_LABEL,
  replyStore,
  SERIES,
  warningStore,
  WARNINGS_TO_SUSPEND,
} from "../data/mock";
import type {
  ContentAccess,
  ContentFilters,
  ContentInput,
  ContentInsights,
  ContentItem,
  ContentList,
  ContentStats,
  ContentStatus,
  PublishMode,
  RemoveReason,
  Reply,
  ReplyPage,
  ReplySort,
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

/** The mock has no real history, so "vs last month" compares with these. */
const LAST_MONTH_REPLIES = 323;

/** Small stable number from an id, so each piece's "vs last month" stays put between visits. */
const hash = (id: string) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

export const contentService = {
  async getStats(): Promise<ContentStats> {
    if (!isMockMode) return apiRequest<ContentStats>("/content/stats");
    await delay(200);
    promoteDue();
    const published = contentStore.filter((c) => c.status === "published");
    const monthAgo = Date.now() - 30 * 86_400_000;
    const weekAhead = Date.now() + 7 * 86_400_000;
    const scheduled = contentStore.filter((c) => c.status === "scheduled");
    const repliesThisMonth = [...replyStore.values()].flat().filter((r) => new Date(r.createdAt).getTime() >= monthAgo).length;
    return {
      published: published.length,
      publishedChange: published.filter((c) => new Date(c.publishAt ?? 0).getTime() >= monthAgo).length,
      scheduled: scheduled.length,
      queuedThisWeek: scheduled.filter((c) => new Date(c.publishAt ?? 0).getTime() <= weekAhead).length,
      viewsThisMonth: 18_420 + published.reduce((s, c) => s + (c.views > 2410 ? c.views - 2410 : 0), 0),
      viewsChange: 12,
      avgCompletion: published.length ? Math.round(published.reduce((s, c) => s + c.completion, 0) / published.length) : 0,
      repliesThisMonth,
      repliesChange: repliesThisMonth - LAST_MONTH_REPLIES,
    };
  },

  async list(f: ContentFilters): Promise<ContentList> {
    if (!isMockMode) return apiRequest<ContentList>("/content", { query: { ...f } });
    await delay(250);
    promoteDue();
    const q = f.search.trim().toLowerCase();
    const searched = contentStore.filter((c) => !q || c.title.toLowerCase().includes(q));
    // Each filter's counts respect the other filters, so the numbers match what you'd get.
    // Status chips are library totals, so they ignore the tier tab (All = every piece).
    const where = (c: ContentItem, skip: "status" | "type" | "access" | "group" | "series" | "none") =>
      (skip === "status" || f.status === "all" || c.status === f.status) &&
      (skip === "type" || f.type === "all" || c.type === f.type) &&
      (skip === "access" || c.access === f.access) &&
      (skip === "group" || !f.group || c.group === f.group) &&
      (skip === "series" || !f.series || c.series === f.series);
    const rows = searched.filter((c) => where(c, "none")).sort(compare);
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    const forStatus = searched.filter((c) => (f.type === "all" || c.type === f.type) && (!f.group || c.group === f.group) && (!f.series || c.series === f.series));
    const statusCounts = count(forStatus, (c) => c.status, ["published", "scheduled", "draft"] as const);
    const byType = searched.filter((c) => where(c, "type"));
    const typeCounts = count(byType, (c) => c.type, ["video", "audio", "read"] as const);
    const inTier = contentStore.filter((c) => c.access === f.access);
    const live = inTier.filter((c) => c.status === "published");
    const members = AUDIENCE[f.access];
    return {
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      statusCounts: { ...statusCounts, all: forStatus.length },
      typeCounts: { ...typeCounts, all: byType.length },
      accessCounts: count(searched.filter((c) => where(c, "access")), (c) => c.access, ["everyone", "boss", "leader", "inner"] as const),
      groupCounts: count(searched.filter((c) => where(c, "group")), (c) => c.group, GROUPS),
      seriesCounts: count(searched.filter((c) => where(c, "series")), (c) => c.series ?? "", SERIES),
      tier: {
        pieces: inTier.length,
        members,
        avgCompletion: live.length ? Math.round(live.reduce((s, c) => s + c.completion, 0) / live.length) : 0,
        openedPerMember: Math.min(live.length, Math.round((live.reduce((s, c) => s + c.views, 0) * 0.45 * 10) / members) / 10),
        upgrades: live.reduce((s, c) => s + c.upgrades, 0),
      },
    };
  },

  async get(id: string): Promise<ContentItem> {
    if (!isMockMode) return apiRequest<ContentItem>(`/content/${id}`);
    await delay(200);
    promoteDue();
    return { ...find(id) };
  },

  /** Month-on-month change for one published piece. */
  async insights(id: string): Promise<ContentInsights> {
    if (!isMockMode) return apiRequest<ContentInsights>(`/content/${id}/insights`);
    await delay(200);
    const item = find(id);
    if (item.id === contentStore.find((c) => c.title === "Morning reflection: on rest")?.id)
      return { viewsChange: 12, likesChange: 34, repliesChange: 9, completionChange: 5 };
    const h = hash(item.id);
    return {
      viewsChange: (h % 19) - 4,
      likesChange: Math.round(item.likes * (((h >> 3) % 9) / 100)),
      repliesChange: Math.round(item.replies * (((h >> 5) % 30) / 100)),
      completionChange: ((h >> 7) % 9) - 3,
    };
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
      likes: 0,
      replies: 0,
      upgrades: 0,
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
      likes: 0,
      replies: 0,
      upgrades: 0,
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

/* ---------- Replies ---------- */

function findReply(id: string): { list: Reply[]; reply: Reply; parent?: Reply } {
  for (const list of replyStore.values()) {
    for (const r of list) {
      if (r.id === id) return { list, reply: r };
      const child = r.responses.find((x) => x.id === id);
      if (child) return { list, reply: child, parent: r };
    }
  }
  throw new ApiError(404, "That reply is gone");
}

const recount = (contentId: string) => {
  const item = contentStore.find((c) => c.id === contentId);
  if (item) item.replies = replyStore.get(contentId)?.length ?? 0;
};

const titleOf = (contentId: string) => contentStore.find((c) => c.id === contentId)?.title ?? "a post";

const withWarnings = (r: Reply): Reply => ({
  ...r,
  author: r.author.id === "dang" ? r.author : { ...r.author, warnings: warningStore.get(r.author.id) ?? 0 },
  responses: r.responses.map(withWarnings),
});

/** Writes to the moderation action log under the signed-in admin. */
function log(action: "warn" | "remove" | "suspend", subject: string, reason: string, outcome: string, note?: string) {
  logStore.unshift({ id: nextLogId(), action, subject, reason, outcome, moderatorId: ME_ID, at: new Date().toISOString(), note });
}

const ordinal = (n: number) => ["First", "Second", "Third", "Fourth", "Fifth"][n - 1] ?? `${n}th`;

/** Adds a warning. Returns the new count; the third suspends her. */
function addWarning(memberId: string, name: string, reason: string, contentId: string): number {
  const n = (warningStore.get(memberId) ?? 0) + 1;
  warningStore.set(memberId, n);
  log("warn", name, reason, `${ordinal(n)} warning`, `On a reply under “${titleOf(contentId)}”.`);
  if (n >= WARNINGS_TO_SUSPEND) log("suspend", name, `${reason}, after ${n} warnings`, "7 days");
  return n;
}

export type RemovedReply = { reply: Reply; index: number; parentId?: string; warned?: number };

export const replyService = {
  async list(contentId: string, limit: number, sort: ReplySort): Promise<ReplyPage> {
    if (!isMockMode) return apiRequest<ReplyPage>(`/content/${contentId}/replies`, { query: { limit, sort } });
    await delay(250);
    const list = replyStore.get(contentId) ?? [];
    const sorted =
      sort === "newest" ? [...list] : sort === "oldest" ? [...list].reverse() : [...list].sort((a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt));
    // Pinned replies sit on top whatever the sort.
    sorted.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    const byTier: Record<ContentAccess, number> = { everyone: 0, boss: 0, leader: 0, inner: 0 };
    for (const r of list) byTier[r.author.tier ?? "everyone"] += 1;
    const flagged = list.filter((r) => r.reported);
    return {
      items: sorted.slice(0, limit).map(withWarnings),
      total: list.length,
      reported: flagged.length,
      flagged: flagged.map(withWarnings),
      byTier,
    };
  },

  /** A new reply from DANG directly under the piece. */
  async post(contentId: string, body: string, imageUrl?: string): Promise<Reply> {
    if (!isMockMode) return apiRequest<Reply>(`/content/${contentId}/replies`, { method: "POST", body: { body, imageUrl } });
    await delay(400);
    const text = body.trim();
    if (!text && !imageUrl) throw new ApiError(422, "Write something first");
    const r: Reply = { id: createId(), contentId, author: DANG_AUTHOR, body: text, imageUrl, createdAt: new Date().toISOString(), likes: 0, reported: false, responses: [] };
    const list = replyStore.get(contentId);
    if (!list) throw new ApiError(404, "That post is gone");
    list.unshift(r);
    recount(contentId);
    return r;
  },

  /** Answers a member's reply as DANG; the answer sits under it. */
  async respond(replyId: string, body: string): Promise<Reply> {
    if (!isMockMode) return apiRequest<Reply>(`/content/replies/${replyId}/responses`, { method: "POST", body: { body } });
    await delay(400);
    const text = body.trim();
    if (!text) throw new ApiError(422, "Write something first");
    const { reply, parent } = findReply(replyId);
    const target = parent ?? reply;
    const r: Reply = { id: createId(), contentId: target.contentId, author: DANG_AUTHOR, body: text, createdAt: new Date().toISOString(), likes: 0, reported: false, responses: [] };
    target.responses.push(r);
    return r;
  },

  /** Only one reply is pinned per piece. */
  async pin(replyId: string, pinned: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/content/replies/${replyId}`, { method: "PATCH", body: { pinned } });
    await delay(250);
    const { list, reply, parent } = findReply(replyId);
    if (parent) throw new ApiError(422, "Only top-level replies can be pinned");
    if (pinned) list.forEach((r) => (r.pinned = false));
    reply.pinned = pinned;
  },

  /** Removes a reply. A moderation action: logged, and optionally a warning. Returns what's needed to put it back. */
  async remove(replyId: string, opts: { reason?: RemoveReason; warn?: boolean } = {}): Promise<RemovedReply> {
    if (!isMockMode) return apiRequest(`/content/replies/${replyId}`, { method: "DELETE", body: opts });
    await delay(300);
    const { list, reply, parent } = findReply(replyId);
    const member = reply.author.id !== "dang";
    const reason = REMOVE_REASON_LABEL[opts.reason ?? "other"];
    if (member) log("remove", reply.author.name, reason, "Reply removed", `“${reply.body.slice(0, 120)}” under “${titleOf(reply.contentId)}”.`);
    const warned = member && opts.warn ? addWarning(reply.author.id, reply.author.name, reason, reply.contentId) : undefined;
    if (parent) {
      const index = parent.responses.indexOf(reply);
      parent.responses.splice(index, 1);
      return { reply, index, parentId: parent.id, warned };
    }
    const index = list.indexOf(reply);
    list.splice(index, 1);
    recount(reply.contentId);
    return { reply, index, warned };
  },

  /** Puts a removed reply back. A warning that went with it stays (it is in the log). */
  async restore(v: RemovedReply): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/content/replies/${v.reply.id}/restore`, { method: "POST" });
    await delay(250);
    if (v.parentId) {
      findReply(v.parentId).reply.responses.splice(v.index, 0, v.reply);
      return;
    }
    const list = replyStore.get(v.reply.contentId);
    if (!list) throw new ApiError(404, "That post is gone");
    list.splice(Math.min(v.index, list.length), 0, v.reply);
    recount(v.reply.contentId);
  },

  /** Warns the author without removing the reply. Returns her new warning count. */
  async warn(replyId: string, reason: RemoveReason): Promise<number> {
    if (!isMockMode) return apiRequest<number>(`/content/replies/${replyId}/warn`, { method: "POST", body: { reason } });
    await delay(300);
    const { reply } = findReply(replyId);
    if (reply.author.id === "dang") throw new ApiError(422, "You can’t warn DANG");
    return addWarning(reply.author.id, reply.author.name, REMOVE_REASON_LABEL[reason], reply.contentId);
  },

  /** Clears a report: the reply stays up. */
  async keep(replyId: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/content/replies/${replyId}/keep`, { method: "POST" });
    await delay(250);
    const { reply } = findReply(replyId);
    reply.reported = false;
    reply.reportReason = undefined;
    reply.reportCount = undefined;
  },
};

export const audienceFor = (access: ContentAccess) => AUDIENCE[access];
