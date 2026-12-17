import type { HelpCategory, HelpQuestionInput } from "@/features/communications/types";
import { http } from "./core/http-client";
import { helpCategoriesSchema, helpCategorySchema, helpQuestionSchema, helpQuestionsSchema, helpStatsSchema, ICON_NAME } from "./contracts/help.contract";

const enc = encodeURIComponent;
const base = "/admin/help";

const categoryBody = (v: Omit<HelpCategory, "id">) => ({
  name: v.name.trim(),
  description: v.description.trim(),
  icon: ICON_NAME[v.icon],
  color: v.color,
  isVisible: v.visible,
});

/** Help Centre admin: categories and questions members read in the app. */
export const helpService = {
  stats(signal?: AbortSignal) {
    return http.get(`${base}/overview`, { signal, schema: helpStatsSchema });
  },

  /** In member order, with published and draft counts. */
  categories(signal?: AbortSignal) {
    return http.get(`${base}/categories`, { signal, schema: helpCategoriesSchema });
  },

  saveCategory(id: string | null, v: Omit<HelpCategory, "id">) {
    return id
      ? http.patch(`${base}/categories/${enc(id)}`, { body: categoryBody(v), schema: helpCategorySchema })
      : http.post(`${base}/categories`, { body: categoryBody(v), schema: helpCategorySchema });
  },

  /** Only an empty category can be deleted. */
  deleteCategory(id: string) {
    return http.delete(`${base}/categories/${enc(id)}`);
  },

  reorderCategories(ids: string[]) {
    return http.put(`${base}/categories/order`, { body: { ids } });
  },

  /** In member order; `q` searches the question and the answer. */
  questions(categoryId: string, q: string, signal?: AbortSignal) {
    return http.get(`${base}/categories/${enc(categoryId)}/questions`, { query: { q: q.trim() || undefined }, signal, schema: helpQuestionsSchema });
  },

  reorderQuestions(categoryId: string, ids: string[]) {
    return http.put(`${base}/categories/${enc(categoryId)}/questions/order`, { body: { ids } });
  },

  /** Saved as a draft, or published straight away. */
  createQuestion(v: HelpQuestionInput & { publish: boolean }) {
    return http.post(`${base}/questions`, { body: { categoryId: v.categoryId, question: v.question.trim(), answer: v.answer.trim(), publish: v.publish }, schema: helpQuestionSchema });
  },

  /** Edit the text, or move it to another category (it goes to the end). */
  updateQuestion(id: string, patch: Partial<HelpQuestionInput>) {
    return http.patch(`${base}/questions/${enc(id)}`, { body: patch, schema: helpQuestionSchema });
  },

  publish(id: string) {
    return http.post(`${base}/questions/${enc(id)}/publish`, { schema: helpQuestionSchema });
  },

  /** Back to draft: members stop seeing it. */
  unpublish(id: string) {
    return http.post(`${base}/questions/${enc(id)}/unpublish`, { schema: helpQuestionSchema });
  },

  duplicate(id: string) {
    return http.post(`${base}/questions/${enc(id)}/duplicate`, { schema: helpQuestionSchema });
  },

  deleteQuestion(id: string) {
    return http.delete(`${base}/questions/${enc(id)}`);
  },
};
