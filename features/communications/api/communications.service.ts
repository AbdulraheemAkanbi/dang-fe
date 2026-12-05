import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { ALL_MEMBERS, announcementStore, categoryStore, ME_ID, questionStore, SPACES, ticketStore, TIER_COUNT, TIER_LABEL } from "../data/mock";
import type {
  Announcement,
  AnnouncementFilters,
  AnnouncementInput,
  AnnouncementList,
  Attachment,
  Audience,
  CommsStats,
  HelpCategory,
  HelpQuestion,
  HelpStats,
  SupportStats,
  Ticket,
  TicketFilters,
  TicketList,
  TicketPriority,
  TicketScope,
} from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = 86_400_000;

function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(page, totalPages);
  return { items: items.slice((p - 1) * pageSize, p * pageSize), page: p, pageSize, totalItems: items.length, totalPages };
}

export function audienceSize(a: Audience): number {
  if (a.kind === "all") return ALL_MEMBERS;
  if (a.kind === "tiers") return a.tiers.reduce((n, t) => n + TIER_COUNT[t], 0);
  return SPACES.find((s) => s.id === a.spaceId)?.members ?? 0;
}

export function audienceLabel(a: Audience): string {
  if (a.kind === "all") return "All members";
  if (a.kind === "tiers") return a.tiers.map((t) => TIER_LABEL[t]).join(", ") || "No tier picked";
  return SPACES.find((s) => s.id === a.spaceId)?.name ?? "A space";
}

function findAnn(id: string) {
  const a = announcementStore.find((x) => x.id === id);
  if (!a) throw new ApiError(404, "Announcement not found");
  return a;
}
function findTicket(id: string) {
  const t = ticketStore.find((x) => x.id === id);
  if (!t) throw new ApiError(404, "Ticket not found");
  return t;
}
function findQuestion(id: string) {
  const q = questionStore.find((x) => x.id === id);
  if (!q) throw new ApiError(404, "Question not found");
  return q;
}

/** "All" tickets = anything touched in the last 7 days; "Resolved" = every resolved ticket. */
function inScope(t: Ticket, scope: TicketScope, now: number) {
  if (scope === "resolved") return t.status === "resolved";
  if (scope === "all") return now - new Date(t.updatedAt).getTime() < 7 * DAY;
  if (t.status === "resolved") return false;
  return scope === "unassigned" ? t.assigneeId === null : t.assigneeId === ME_ID;
}

function applyInput(a: Announcement, input: AnnouncementInput) {
  a.title = input.title.trim();
  a.message = input.message.trim();
  a.channels = input.channels;
  a.audience = input.audience;
  a.opensId = input.opensId;
  a.opensUrl = input.opensUrl;
  a.image = input.image;
  a.timezone = input.timezone;
  a.updatedAt = new Date().toISOString();
  if (input.when === "now") {
    a.status = "sent";
    a.at = new Date().toISOString();
    a.reached = audienceSize(input.audience);
    a.opened = 0;
  } else if (input.when) {
    if (new Date(input.when).getTime() <= Date.now()) throw new ApiError(422, "Pick a time in the future.");
    a.status = "scheduled";
    a.at = input.when;
  } else {
    a.status = "draft";
    a.at = undefined;
  }
}

export const communicationsService = {
  /* ---------------- Announcements ---------------- */

  async getStats(): Promise<CommsStats> {
    if (!isMockMode) return apiRequest<CommsStats>("/communications/stats");
    await delay(200);
    const now = Date.now();
    const sent = announcementStore.filter((a) => a.status === "sent" && now - new Date(a.at ?? 0).getTime() < 30 * DAY);
    const opened = sent.reduce((n, a) => n + (a.opened ?? 0), 0);
    const reached = sent.reduce((n, a) => n + (a.reached ?? 0), 0);
    const scheduled = announcementStore.filter((a) => a.status === "scheduled");
    return {
      sentThisMonth: sent.length,
      sentChange: 8.4,
      scheduled: scheduled.length,
      queuedThisWeek: scheduled.filter((a) => new Date(a.at ?? 0).getTime() - now < 7 * DAY).length,
      reached: ALL_MEMBERS,
      reachedChange: 8.4,
      openRate: reached ? Math.round((opened / reached) * 100) : 0,
      openRateChange: 4.1,
    };
  },

  async listAnnouncements(f: AnnouncementFilters): Promise<AnnouncementList> {
    if (!isMockMode) return apiRequest<AnnouncementList>("/communications/announcements", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const base = announcementStore.filter(
      (a) =>
        (!q || a.title.toLowerCase().includes(q) || a.message.toLowerCase().includes(q)) &&
        (f.channel === "all" || a.channels.includes(f.channel)) &&
        (f.audience === "all" ||
          (f.audience === "space" ? a.audience.kind === "space" : a.audience.kind === "tiers" && a.audience.tiers.includes(f.audience)))
    );
    const rows = base.filter((a) => f.status === "all" || a.status === f.status);
    // Scheduled soonest first, then sent newest first, then drafts.
    const rank = { scheduled: 1, sent: 0, draft: 2 } as const;
    rows.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === "scheduled" ? (a.at ?? "").localeCompare(b.at ?? "") : (b.at ?? b.updatedAt).localeCompare(a.at ?? a.updatedAt)));
    const statusCounts = { all: base.length } as AnnouncementList["statusCounts"];
    for (const s of ["sent", "scheduled", "draft"] as const) statusCounts[s] = base.filter((a) => a.status === s).length;
    return { ...paginate(rows, f.page, f.pageSize), statusCounts };
  },

  async getAnnouncement(id: string): Promise<Announcement> {
    if (!isMockMode) return apiRequest<Announcement>(`/communications/announcements/${id}`);
    await delay(150);
    return { ...findAnn(id) };
  },

  async saveAnnouncement(id: string | null, input: AnnouncementInput): Promise<Announcement> {
    if (!isMockMode) return apiRequest<Announcement>(`/communications/announcements${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: input });
    await delay(input.when === "now" ? 700 : 400);
    if (input.when !== null) {
      if (!input.title.trim()) throw new ApiError(422, "Add a title.");
      if (!input.channels.length) throw new ApiError(422, "Pick at least one channel.");
      if (!audienceSize(input.audience)) throw new ApiError(422, "Pick who gets it.");
    }
    const a = id ? findAnn(id) : ({ id: createId(), title: "", message: "", channels: [], audience: { kind: "all" }, opensId: null, status: "draft", updatedAt: "" } as Announcement);
    if (a.status === "sent") throw new ApiError(409, "Sent announcements cannot be changed.");
    applyInput(a, input);
    if (!id) announcementStore.unshift(a);
    return { ...a };
  },

  /** Scheduled → draft (also the Undo for "Announcement scheduled"). */
  async unschedule(id: string): Promise<Announcement> {
    if (!isMockMode) return apiRequest<Announcement>(`/communications/announcements/${id}/unschedule`, { method: "POST" });
    await delay(300);
    const a = findAnn(id);
    if (a.status !== "scheduled") throw new ApiError(409, "It has already gone out.");
    a.status = "draft";
    a.at = undefined;
    return { ...a };
  },

  async duplicate(id: string): Promise<Announcement> {
    if (!isMockMode) return apiRequest<Announcement>(`/communications/announcements/${id}/duplicate`, { method: "POST" });
    await delay(300);
    const a = findAnn(id);
    const copy: Announcement = { ...a, id: createId(), title: `${a.title} (copy)`, status: "draft", at: undefined, reached: undefined, opened: undefined, updatedAt: new Date().toISOString() };
    announcementStore.unshift(copy);
    return copy;
  },

  async deleteAnnouncement(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/communications/announcements/${id}`, { method: "DELETE" });
    await delay(300);
    const a = findAnn(id);
    if (a.status === "sent") throw new ApiError(409, "Sent announcements stay in the history.");
    announcementStore.splice(announcementStore.indexOf(a), 1);
  },

  /* ---------------- Support ---------------- */

  async supportStats(): Promise<SupportStats> {
    if (!isMockMode) return apiRequest<SupportStats>("/communications/support/stats");
    await delay(200);
    const now = Date.now();
    const unresolved = ticketStore.filter((t) => t.status !== "resolved");
    return {
      open: unresolved.length,
      openChange: 6,
      unassigned: unresolved.filter((t) => !t.assigneeId).length,
      unassignedChange: 3,
      firstReplyMinutes: 192,
      fasterByMinutes: 42,
      resolvedThisWeek: ticketStore.filter((t) => t.status === "resolved" && now - new Date(t.updatedAt).getTime() < 7 * DAY).length + 54,
      resolvedChange: 11,
    };
  },

  async listTickets(f: TicketFilters): Promise<TicketList> {
    if (!isMockMode) return apiRequest<TicketList>("/communications/support/tickets", { query: { ...f } });
    await delay();
    const now = Date.now();
    const q = f.search.trim().toLowerCase();
    const scoped = ticketStore.filter((t) => inScope(t, f.scope, now) && (!q || [t.id, t.subject, t.member.name, t.member.email].some((v) => v.toLowerCase().includes(q))));
    const pass = (t: Ticket, skip: "cat" | "pri" | "who") =>
      (skip === "cat" || !f.categoryId || t.categoryId === f.categoryId) &&
      (skip === "pri" || f.priority === "all" || t.priority === f.priority) &&
      (skip === "who" || !f.assigneeId || (f.assigneeId === "none" ? t.assigneeId === null : t.assigneeId === f.assigneeId));
    const rows = scoped.filter((t) => pass(t, "cat") && pass(t, "pri") && pass(t, "who")).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const tally = (items: Ticket[], key: (t: Ticket) => string) => {
      const out: Record<string, number> = { "": items.length };
      for (const t of items) out[key(t)] = (out[key(t)] ?? 0) + 1;
      return out;
    };
    const byPri = scoped.filter((t) => pass(t, "pri"));
    return {
      ...paginate(rows, f.page, f.pageSize),
      scopeCounts: {
        all: ticketStore.filter((t) => inScope(t, "all", now)).length,
        unassigned: ticketStore.filter((t) => inScope(t, "unassigned", now)).length,
        mine: ticketStore.filter((t) => inScope(t, "mine", now)).length,
        resolved: ticketStore.filter((t) => inScope(t, "resolved", now)).length,
      },
      categoryCounts: tally(scoped.filter((t) => pass(t, "cat")), (t) => t.categoryId),
      priorityCounts: { all: byPri.length, high: byPri.filter((t) => t.priority === "high").length, normal: byPri.filter((t) => t.priority === "normal").length, low: byPri.filter((t) => t.priority === "low").length },
      assigneeCounts: tally(scoped.filter((t) => pass(t, "who")), (t) => t.assigneeId ?? "none"),
      now,
    };
  },

  async getTicket(id: string): Promise<Ticket & { now: number }> {
    if (!isMockMode) return apiRequest(`/communications/support/tickets/${id}`);
    await delay(200);
    const t = findTicket(id);
    return { ...t, messages: [...t.messages], now: Date.now() };
  },

  async updateTicket(id: string, patch: { priority?: TicketPriority; assigneeId?: string | null }): Promise<Ticket> {
    if (!isMockMode) return apiRequest<Ticket>(`/communications/support/tickets/${id}`, { method: "PATCH", body: patch });
    await delay(200);
    const t = findTicket(id);
    if (patch.priority) t.priority = patch.priority;
    if (patch.assigneeId !== undefined) t.assigneeId = patch.assigneeId;
    t.updatedAt = new Date().toISOString();
    return { ...t };
  },

  async reply(id: string, body: string, internal: boolean, attachments: Attachment[], resolve: boolean): Promise<Ticket> {
    if (!isMockMode) return apiRequest<Ticket>(`/communications/support/tickets/${id}/messages`, { method: "POST", body: { body, internal, resolve } });
    await delay(400);
    const t = findTicket(id);
    const at = new Date().toISOString();
    t.messages.push({ id: createId(), from: "admin", authorId: ME_ID, body: body.trim(), at, internal, attachments });
    if (!internal) {
      if (t.firstReplyMinutes === null) t.firstReplyMinutes = Math.max(1, Math.round((Date.now() - new Date(t.createdAt).getTime()) / 60_000));
      t.status = resolve ? "resolved" : "waiting";
    }
    if (!t.assigneeId) t.assigneeId = ME_ID;
    t.updatedAt = at;
    return { ...t };
  },

  async resolve(id: string, closing: string): Promise<Ticket> {
    if (!isMockMode) return apiRequest<Ticket>(`/communications/support/tickets/${id}/resolve`, { method: "POST", body: { closing } });
    await delay(400);
    const t = findTicket(id);
    if (closing.trim()) t.messages.push({ id: createId(), from: "admin", authorId: ME_ID, body: closing.trim(), at: new Date().toISOString(), attachments: [] });
    t.status = "resolved";
    t.updatedAt = new Date().toISOString();
    return { ...t };
  },

  async reopen(id: string): Promise<Ticket> {
    if (!isMockMode) return apiRequest<Ticket>(`/communications/support/tickets/${id}/reopen`, { method: "POST" });
    await delay(300);
    const t = findTicket(id);
    t.status = "open";
    t.updatedAt = new Date().toISOString();
    return { ...t };
  },

  /* ---------------- Help Centre ---------------- */

  async helpStats(): Promise<HelpStats> {
    if (!isMockMode) return apiRequest<HelpStats>("/communications/help/stats");
    await delay(200);
    const published = questionStore.filter((q) => q.status === "published");
    return {
      published: published.length,
      publishedChange: 6,
      drafts: questionStore.length - published.length,
      draftsChange: 2,
      views: 4210,
      viewsChange: 18,
      helpful: Math.round(published.reduce((n, q) => n + q.helpful, 0) / Math.max(1, published.length)),
      helpfulChange: 3,
    };
  },

  async listCategories(): Promise<Array<HelpCategory & { questions: number }>> {
    if (!isMockMode) return apiRequest("/communications/help/categories");
    await delay(200);
    return categoryStore.map((c) => ({ ...c, questions: questionStore.filter((q) => q.categoryId === c.id).length }));
  },

  async saveCategory(id: string | null, v: Omit<HelpCategory, "id">): Promise<HelpCategory> {
    if (!isMockMode) return apiRequest<HelpCategory>(`/communications/help/categories${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: v });
    await delay(300);
    const name = v.name.trim();
    if (name.length < 2) throw new ApiError(422, "Give it a name.");
    if (categoryStore.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) throw new ApiError(409, "There is already a category with that name.");
    if (id) {
      const c = categoryStore.find((x) => x.id === id);
      if (!c) throw new ApiError(404, "Category not found");
      Object.assign(c, { ...v, name });
      return { ...c };
    }
    const c: HelpCategory = { id: createId(), ...v, name };
    categoryStore.push(c);
    return c;
  },

  async listQuestions(categoryId: string, search: string): Promise<HelpQuestion[]> {
    if (!isMockMode) return apiRequest<HelpQuestion[]>(`/communications/help/categories/${categoryId}/questions`, { query: { search } });
    await delay(200);
    const q = search.trim().toLowerCase();
    return questionStore
      .filter((x) => x.categoryId === categoryId && (!q || x.question.toLowerCase().includes(q) || x.answer.toLowerCase().includes(q)))
      .sort((a, b) => a.order - b.order)
      .map((x) => ({ ...x }));
  },

  async createQuestion(categoryId: string): Promise<HelpQuestion> {
    if (!isMockMode) return apiRequest<HelpQuestion>(`/communications/help/categories/${categoryId}/questions`, { method: "POST" });
    await delay(250);
    const now = new Date().toISOString();
    const first = Math.min(0, ...questionStore.filter((x) => x.categoryId === categoryId).map((x) => x.order));
    const q: HelpQuestion = { id: createId(), categoryId, question: "", answer: "", status: "draft", updatedAt: now, updatedBy: "you", createdAt: now, views: 0, helpful: 0, order: first - 1 };
    questionStore.push(q);
    return q;
  },

  async saveQuestion(id: string, patch: Partial<Pick<HelpQuestion, "question" | "answer" | "status" | "categoryId">>): Promise<HelpQuestion> {
    if (!isMockMode) return apiRequest<HelpQuestion>(`/communications/help/questions/${id}`, { method: "PATCH", body: patch });
    await delay(300);
    const q = findQuestion(id);
    const next = { ...q, ...patch };
    if (next.status === "published" && (!next.question.trim() || !next.answer.trim())) throw new ApiError(422, "A published question needs both a question and an answer.");
    Object.assign(q, patch, { updatedAt: new Date().toISOString(), updatedBy: "you" });
    return { ...q };
  },

  async duplicateQuestion(id: string): Promise<HelpQuestion> {
    if (!isMockMode) return apiRequest<HelpQuestion>(`/communications/help/questions/${id}/duplicate`, { method: "POST" });
    await delay(250);
    const q = findQuestion(id);
    const now = new Date().toISOString();
    const copy: HelpQuestion = { ...q, id: createId(), question: `${q.question} (copy)`, status: "draft", views: 0, helpful: 0, createdAt: now, updatedAt: now, updatedBy: "you", order: q.order + 0.5 };
    questionStore.push(copy);
    return copy;
  },

  async deleteQuestion(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/communications/help/questions/${id}`, { method: "DELETE" });
    await delay(250);
    questionStore.splice(questionStore.indexOf(findQuestion(id)), 1);
  },

  async reorderQuestions(ids: string[]): Promise<void> {
    if (!isMockMode) return apiRequest<void>("/communications/help/questions/order", { method: "PUT", body: ids });
    await delay(200);
    ids.forEach((id, i) => {
      const q = questionStore.find((x) => x.id === id);
      if (q) q.order = i;
    });
  },
};
