import { z } from "zod";
import type { CategoryIcon, HelpCategoryRow, HelpQuestion, HelpStats } from "@/features/communications/types";
import { body, bool, isObj, num, rows, str } from "./moderation.contract";

/**
 * Help Centre admin (`/admin/help/*`). Swagger documents no response bodies, so the parsers are
 * tolerant. Categories and the overview were checked live (Dec 2026); no question existed yet, so the
 * question parser reads the likely spellings.
 */

export const CATEGORY_COLORS = ["#6660e0", "#1f9d63", "#d6479b", "#2f6fe0", "#d9772e", "#1f9d83", "#8a3fe0"];

/** Our tile icons ⇄ the icon names the member app knows (lucide names). */
export const ICON_NAME: Record<CategoryIcon, string> = {
  user: "user",
  card: "credit-card",
  message: "message-circle",
  book: "book-open",
  calendar: "calendar",
  shield: "shield",
  users: "users",
  bag: "shopping-bag",
};

const FROM_NAME: Record<string, CategoryIcon> = {
  ...Object.fromEntries(Object.entries(ICON_NAME).map(([k, v]) => [v, k as CategoryIcon])),
  ...Object.fromEntries(Object.keys(ICON_NAME).map((k) => [k, k as CategoryIcon])),
  "message-square": "message",
  book: "book",
  lock: "shield",
  "shield-check": "shield",
  "shopping-cart": "bag",
  wallet: "card",
};

/** No icon saved yet (the seeded categories have none): guess one from the name. */
function guessIcon(name: string): CategoryIcon {
  const n = name.toLowerCase();
  if (/bill|pay|plan|member/.test(n)) return "card";
  if (/message|connect|chat/.test(n)) return "message";
  if (/learn|course/.test(n)) return "book";
  if (/event|hangout/.test(n)) return "calendar";
  if (/privacy|secur|safe/.test(n)) return "shield";
  if (/community|circle|space/.test(n)) return "users";
  if (/shop|commerce|order/.test(n)) return "bag";
  return "user";
}

function toCategory(v: unknown, i: number): HelpCategoryRow {
  const name = str(v, "name", "title") ?? "Untitled";
  const icon = str(v, "icon");
  const color = str(v, "color", "colour");
  const published = num(v, "published", "publishedCount", "counts.published") ?? 0;
  const drafts = num(v, "drafts", "draftCount", "counts.drafts") ?? 0;
  return {
    id: str(v, "id") ?? `cat-${i}`,
    name,
    description: str(v, "description") ?? "",
    icon: (icon && FROM_NAME[icon]) || guessIcon(name),
    color: color && /^#[0-9a-f]{6}$/i.test(color) ? color : CATEGORY_COLORS[i % CATEGORY_COLORS.length]!,
    visible: bool(v, "isVisible", "visible") ?? true,
    published,
    drafts,
    questions: num(v, "questionCount", "total") ?? published + drafts,
  };
}

/** `views`, `helpfulPercent` or `helpful: { percent }`. */
function toQuestion(v: unknown, categoryId = ""): HelpQuestion {
  const status = (str(v, "status") ?? "").toUpperCase();
  const published = status ? status === "PUBLISHED" : Boolean(str(v, "publishedAt"));
  const updatedBy = at(v, "updatedBy") ?? at(v, "lastEditedBy") ?? at(v, "author");
  const created = str(v, "createdAt") ?? new Date(0).toISOString();
  return {
    id: str(v, "id") ?? "",
    categoryId: str(v, "categoryId", "category.id") ?? categoryId,
    question: str(v, "question", "title") ?? "",
    answer: typeof (v as { answer?: unknown })?.answer === "string" ? (v as { answer: string }).answer : (str(v, "body") ?? ""),
    status: published ? "published" : "draft",
    updatedAt: str(v, "updatedAt") ?? created,
    updatedBy: typeof updatedBy === "string" ? updatedBy : (str(updatedBy, "displayName", "name", "email") ?? null),
    createdAt: created,
    views: num(v, "views", "viewCount", "viewsCount") ?? 0,
    helpful: num(v, "helpfulPercent", "percentHelpful", "helpful.percent", "helpful") ?? null,
  };
}

function at(v: unknown, key: string): unknown {
  return isObj(v) ? v[key] : undefined;
}

export const helpStatsSchema = z.unknown().transform((raw): HelpStats => {
  const v = body(raw);
  return {
    published: num(v, "publishedQuestions.total", "published") ?? 0,
    publishedThisMonth: num(v, "publishedQuestions.publishedThisMonth") ?? 0,
    drafts: num(v, "drafts.total", "drafts") ?? 0,
    draftsThisMonth: num(v, "drafts.createdThisMonth") ?? 0,
    views: num(v, "viewsThisMonth.total", "viewsThisMonth") ?? 0,
    viewsChange: num(v, "viewsThisMonth.changePercent") ?? null,
    helpful: num(v, "markedHelpful.percent") ?? null,
    helpfulVotes: num(v, "markedHelpful.votes") ?? 0,
    helpfulChange: num(v, "markedHelpful.changePoints") ?? null,
  };
});

export const helpCategoriesSchema = z.unknown().transform((v) => rows(v, "items", "data", "categories").map(toCategory));
export const helpCategorySchema = z.unknown().transform((v) => toCategory(body(v), 0));

/** `{ category, items }`, items in member order. */
export const helpQuestionsSchema = z.unknown().transform((v) => {
  const categoryId = str(v, "category.id") ?? "";
  return rows(v, "items", "data", "questions").map((q) => toQuestion(q, categoryId));
});
export const helpQuestionSchema = z.unknown().transform((v) => {
  const b = body(v);
  return toQuestion(isObj(b.question) ? b.question : b);
});
