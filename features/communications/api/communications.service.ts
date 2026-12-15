import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { categoryStore, questionStore } from "../data/mock";
import type { HelpCategory, HelpQuestion, HelpStats } from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function findQuestion(id: string) {
  const q = questionStore.find((x) => x.id === id);
  if (!q) throw new ApiError(404, "Question not found");
  return q;
}

/** Help Centre only (still mock). Announcements and Support moved to `services/`. */
export const communicationsService = {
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
