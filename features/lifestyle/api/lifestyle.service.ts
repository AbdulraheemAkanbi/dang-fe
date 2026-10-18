import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { toYmd } from "@/lib/format";
import type { Paginated } from "@/types/common";
import { dropStore, feedbackStore, statsMock, testerStore } from "../data/mock";
import type {
  Drop,
  DropFilters,
  DropInput,
  DropList,
  FeedbackFilters,
  FeedbackList,
  LifestyleStats,
  Tester,
  TesterFilters,
  TesterList,
} from "../types";

const HOUR = 3_600_000;
const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const TREND = { changePercent: 8.4, periodLabel: "vs last month" };

function paginate<T>(all: T[], page: number, pageSize: number): Paginated<T> {
  const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  return { items: all.slice(start, start + pageSize), page: current, pageSize, totalItems: all.length, totalPages };
}

const matches = (q: string, ...fields: string[]) => !q || fields.some((f) => f.toLowerCase().includes(q));

function findDrop(id: string): Drop {
  const d = dropStore.find((x) => x.id === id);
  if (!d) throw new ApiError(404, "Drop not found");
  return d;
}

function buildDrop(input: DropInput, id: string): Drop {
  return {
    ...input,
    id,
    expiresAt: new Date(new Date(input.publishedAt).getTime() + input.earlyAccessHours * HOUR).toISOString(),
  };
}

export const lifestyleService = {
  async getStats(): Promise<LifestyleStats> {
    if (!isMockMode) return apiRequest<LifestyleStats>("/lifestyle/stats");
    await delay();
    return {
      activeDrops: { value: dropStore.filter((d) => d.status === "active").length, trend: TREND },
      pendingApplications: { value: testerStore.filter((t) => t.status === "pending").length, trend: TREND },
      activeTesters: { value: testerStore.filter((t) => t.status === "selected").length, trend: TREND },
      feedbackRate: statsMock.feedbackRate,
    };
  },

  async listDrops(f: DropFilters): Promise<DropList> {
    if (!isMockMode) return apiRequest<DropList>("/lifestyle/drops", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const rows = dropStore
      .filter((d) => matches(q, d.title) && (!f.status || d.status === f.status))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return paginate(rows.map((d) => ({ ...d })), f.page, f.pageSize);
  },

  async getDrop(id: string): Promise<Drop> {
    if (!isMockMode) return apiRequest<Drop>(`/lifestyle/drops/${id}`);
    await delay(200);
    return { ...findDrop(id) };
  },

  async createDrop(input: DropInput): Promise<Drop> {
    if (!isMockMode) return apiRequest<Drop>("/lifestyle/drops", { method: "POST", body: input });
    await delay(500);
    const created = buildDrop(input, createId());
    dropStore.unshift(created);
    return created;
  },

  async updateDrop(id: string, input: DropInput): Promise<Drop> {
    if (!isMockMode) return apiRequest<Drop>(`/lifestyle/drops/${id}`, { method: "PATCH", body: input });
    await delay(500);
    const index = dropStore.findIndex((d) => d.id === id);
    if (index < 0) throw new ApiError(404, "Drop not found");
    const updated = buildDrop(input, id);
    dropStore[index] = updated;
    return updated;
  },

  async deleteDrop(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/lifestyle/drops/${id}`, { method: "DELETE" });
    await delay(400);
    const index = dropStore.findIndex((d) => d.id === id);
    if (index >= 0) dropStore.splice(index, 1);
  },

  async listTesters(f: TesterFilters): Promise<TesterList> {
    if (!isMockMode) return apiRequest<TesterList>("/lifestyle/testers", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const rows = testerStore
      .filter(
        (t) =>
          matches(q, t.name, t.username) &&
          (!f.interest || t.interests.includes(f.interest)) &&
          (!f.date || toYmd(t.appliedAt) === f.date) &&
          (!f.status || t.status === f.status)
      )
      .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
    return paginate(rows.map((t) => ({ ...t })), f.page, f.pageSize);
  },

  async decideTester(id: string, status: "selected" | "rejected"): Promise<Tester> {
    if (!isMockMode)
      return apiRequest<Tester>(`/lifestyle/testers/${id}`, { method: "PATCH", body: { status } });
    await delay(400);
    const tester = testerStore.find((t) => t.id === id);
    if (!tester) throw new ApiError(404, "Application not found");
    tester.status = status;
    return { ...tester };
  },

  async listFeedback(f: FeedbackFilters): Promise<FeedbackList> {
    if (!isMockMode) return apiRequest<FeedbackList>("/lifestyle/feedback", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const rows = feedbackStore
      .filter(
        (x) =>
          matches(q, x.name, x.username) &&
          (!f.interest || x.productCategory === f.interest) &&
          (!f.date || toYmd(x.submittedAt) === f.date) &&
          (!f.wouldBuy || x.wouldBuy === f.wouldBuy)
      )
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return paginate(rows.map((x) => ({ ...x })), f.page, f.pageSize);
  },
};
