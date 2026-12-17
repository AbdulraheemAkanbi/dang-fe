"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Copy, Eye, EyeOff, FileText, FolderInput, HelpCircle, Pencil, Plus, ThumbsUp, Trash2, MoreVertical } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input, Textarea } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { StatCard } from "@/components/ui/stat-card";
import { Switch } from "@/components/ui/switch";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { CATEGORY_COLORS } from "@/services/contracts/help.contract";
import {
  commsKeys,
  useCategories,
  useCreateQuestion,
  useDeleteCategory,
  useDeleteQuestion,
  useDuplicateQuestion,
  useHelpStats,
  useQuestions,
  useReorderCategories,
  useReorderQuestions,
  useSaveCategory,
  useSaveQuestion,
} from "../hooks/use-communications";
import type { CategoryIcon, HelpCategory, HelpCategoryRow, HelpQuestion } from "../types";
import { CATEGORY_ICON, CategoryTile, useCommsUi } from "./shared";

/** The picked category, or Membership & Billing (second in the list) until one is picked. */
export function useActiveCategoryId(enabled = true) {
  const picked = useCommsUi((s) => s.categoryId);
  const cats = useCategories(enabled);
  return picked ?? cats.data?.[1]?.id ?? cats.data?.[0]?.id ?? null;
}

/** `openQuestionId` while a new question is being written (nothing is saved until Save draft or Publish). */
export const NEW_QUESTION = "new";

const Q_MIN = 5;
const Q_MAX = 200;
const A_MAX = 20_000;

const ICONS = Object.keys(CATEGORY_ICON) as CategoryIcon[];
const stamp = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
const stampTime = (iso: string) => `${stamp(iso)}, ${new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" })}`;

function QuestionEditor({ q, categoryId, onDone }: { q: HelpQuestion | null; categoryId: string; onDone: () => void }) {
  const toast = useToastStore((s) => s.push);
  const save = useSaveQuestion();
  const create = useCreateQuestion();
  const [question, setQuestion] = useState(q?.question ?? "");
  const [answer, setAnswer] = useState(q?.answer ?? "");
  const [pending, setPending] = useState<"save" | "publish" | null>(null);
  const id = q?.id ?? NEW_QUESTION;
  const dirty = question !== (q?.question ?? "") || answer !== (q?.answer ?? "");
  const tooShort = question.trim().length < Q_MIN;
  const ready = !tooShort && answer.trim().length > 0;
  const busy = save.isPending || create.isPending;
  const fail = (title: string) => (e: Error) => (setPending(null), toast({ tone: "error", title, description: e.message }));

  const submit = (publish: boolean) => {
    setPending(publish ? "publish" : "save");
    const text = { question: question.trim(), answer: answer.trim() };
    if (!q) {
      create.mutate(
        { categoryId, ...text, publish },
        { onSuccess: () => (toast({ tone: "success", title: publish ? "Published" : "Saved as a draft", description: text.question }), onDone()), onError: fail(publish ? "Not published" : "Not saved") }
      );
      return;
    }
    save.mutate(
      { id: q.id, patch: dirty ? text : {}, publish: publish || undefined },
      {
        onSuccess: () => (toast({ tone: "success", title: publish ? "Published" : "Changes saved", description: publish ? text.question : `${text.question} updated` }), onDone()),
        onError: fail(publish ? "Not published" : "Not saved"),
      }
    );
  };

  return (
    <div className="space-y-4 px-4 pb-4">
      <div>
        <FieldLabel htmlFor={`q-${id}`}>Question</FieldLabel>
        <Input id={`q-${id}`} autoFocus={!q} value={question} maxLength={Q_MAX} placeholder="What members ask, in their words" onChange={(e) => setQuestion(e.target.value)} />
        {tooShort && question.trim() && <p className="mt-1 text-xs text-ink-subtle">At least {Q_MIN} characters.</p>}
      </div>
      <div>
        <FieldLabel htmlFor={`a-${id}`}>Answer</FieldLabel>
        <Textarea id={`a-${id}`} rows={5} value={answer} maxLength={A_MAX} placeholder="The answer members see" onChange={(e) => setAnswer(e.target.value)} />
        <p className="mt-1 text-xs text-ink-subtle">Markdown works: **bold**, lists and links.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-subtle">{q ? `Last saved ${stampTime(q.updatedAt)}${q.updatedBy ? ` by ${q.updatedBy}` : ""}` : "Not saved yet"}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onDone} disabled={busy}>
            Cancel
          </Button>
          {(!q || q.status === "draft") && (
            <Button variant="outline" disabled={!ready || busy} loading={pending === "publish"} onClick={() => submit(true)}>
              Publish
            </Button>
          )}
          <Button disabled={!ready || busy || (q !== null && !dirty)} loading={pending === "save"} onClick={() => submit(false)}>
            {q ? "Save changes" : "Save draft"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CategoryDialog({ open, category, onClose }: { open: boolean; category: HelpCategory | null; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const save = useSaveCategory();
  const setCategoryId = useCommsUi((s) => s.setCategoryId);
  const [v, setV] = useState<Omit<HelpCategory, "id">>(category ?? { name: "", description: "", icon: "user", color: CATEGORY_COLORS[0]!, visible: true });
  const [error, setError] = useState("");
  return (
    <DecisionDialog
      open={open}
      icon={<CategoryTile icon={v.icon} color={v.color} />}
      tile="bg-transparent"
      title={category ? "Edit category" : "New category"}
      description="Members see this on the Help Centre home screen."
      confirmLabel={category ? "Save category" : "Create category"}
      confirmVariant="primary"
      confirmDisabled={v.name.trim().length < 2}
      loading={save.isPending}
      onCancel={onClose}
      onConfirm={() =>
        save.mutate(
          { id: category?.id ?? null, values: v },
          {
            onSuccess: (c) => {
              toast({ tone: "success", title: category ? "Category saved" : "Category created", description: c.name });
              if (!category) setCategoryId(c.id);
              onClose();
            },
            onError: (e) => setError(e.message),
          }
        )
      }
    >
      <div>
        <FieldLabel htmlFor="cat-name">Category name</FieldLabel>
        <Input id="cat-name" value={v.name} invalid={Boolean(error)} onChange={(e) => (setV({ ...v, name: e.target.value }), setError(""))} />
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div>
        <FieldLabel htmlFor="cat-desc">Description</FieldLabel>
        <Input id="cat-desc" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
        <p className="mt-1 text-xs text-ink-subtle">Shown under the category name on the member’s Help Hub.</p>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink">Icon</legend>
        <div className="flex flex-wrap gap-2">
          {ICONS.map((i) => {
            const Icon = CATEGORY_ICON[i];
            return (
              <button key={i} type="button" aria-label={i} aria-pressed={v.icon === i} onClick={() => setV({ ...v, icon: i })} className={cn("flex size-9 items-center justify-center rounded-lg border", v.icon === i ? "border-brand-500 bg-brand-50 text-brand-500 ring-1 ring-brand-500" : "border-line text-ink-muted hover:bg-surface-page")}>
                <Icon className="size-4" aria-hidden />
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink">Colour</legend>
        <div className="flex flex-wrap gap-2.5">
          {CATEGORY_COLORS.map((c) => (
            <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={v.color === c} onClick={() => setV({ ...v, color: c })} className={cn("size-7 rounded-full ring-offset-2", v.color === c && "ring-2 ring-ink/40")} style={{ background: c }} />
          ))}
        </div>
      </fieldset>
      <label className="flex items-center justify-between gap-4 rounded-lg bg-surface-page px-4 py-3">
        <span>
          <span className="block text-sm font-medium">Visible to members</span>
          <span className="block text-xs text-ink-subtle">Hidden categories stay in the admin only</span>
        </span>
        <Switch checked={v.visible} onChange={(e) => setV({ ...v, visible: e.target.checked })} aria-label="Visible to members" />
      </label>
    </DecisionDialog>
  );
}

export function HelpCentreScreen() {
  const toast = useToastStore((s) => s.push);
  const qc = useQueryClient();
  const stats = useHelpStats();
  const cats = useCategories();
  const { setCategoryId, openQuestionId, setOpenQuestionId } = useCommsUi();
  const categoryId = useActiveCategoryId();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const qs = useQuestions(categoryId, debounced);
  const save = useSaveQuestion();
  const delCat = useDeleteCategory();
  const reorderCats = useReorderCategories();
  const [deletingCat, setDeletingCat] = useState<HelpCategoryRow | null>(null);
  const saveCat = useSaveCategory();
  const dup = useDuplicateQuestion();
  const del = useDeleteQuestion();
  const reorder = useReorderQuestions();
  const [categoryDialog, setCategoryDialog] = useState<"new" | "edit" | null>(null);
  const [deleting, setDeleting] = useState<HelpQuestion | null>(null);
  const [moving, setMoving] = useState<HelpQuestion | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const category = cats.data?.find((c) => c.id === categoryId) ?? null;
  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." });
  const s = stats.data;

  const togglePublish = (q: HelpQuestion) =>
    save.mutate(
      { id: q.id, patch: {}, publish: q.status !== "published" },
      { onSuccess: () => toast({ tone: "success", title: q.status === "published" ? "Unpublished" : "Published", description: q.question }), onError: fail }
    );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Published questions" loading={stats.isPending} value={String(s?.published ?? "")} icon={HelpCircle} tone="brand" trend={{ changePercent: s?.publishedThisMonth ?? 0, periodLabel: "this month" }} trendText={`+${s?.publishedThisMonth ?? 0}`} />
        <StatCard label="Drafts" loading={stats.isPending} value={String(s?.drafts ?? "")} icon={Pencil} tone="success" trend={{ changePercent: s?.draftsThisMonth ?? 0, periodLabel: "new this month" }} trendText={`+${s?.draftsThisMonth ?? 0}`} />
        <StatCard
          label="Views this month"
          loading={stats.isPending}
          value={(s?.views ?? 0).toLocaleString("en-NG")}
          icon={Eye}
          tone="pink"
          trend={s?.viewsChange != null ? { changePercent: s.viewsChange, periodLabel: "vs last month" } : undefined}
        />
        <StatCard
          label="Marked helpful"
          loading={stats.isPending}
          value={s?.helpful != null ? `${Math.round(s.helpful)}%` : "—"}
          icon={ThumbsUp}
          tone="warning"
          trend={s?.helpfulChange != null ? { changePercent: s.helpfulChange, periodLabel: "vs last month" } : undefined}
          trendText={s?.helpfulChange != null ? `${s.helpfulChange >= 0 ? "+" : ""}${s.helpfulChange} pts` : undefined}
        />
      </div>

      <Card className="grid overflow-hidden lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="border-b border-line lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between px-4 py-4">
            <h2 className="text-[15px] font-medium">Categories</h2>
            <button type="button" aria-label="New category" onClick={() => setCategoryDialog("new")} className="flex size-7 items-center justify-center rounded-md bg-brand-50 text-brand-500 hover:bg-brand-100">
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
          {cats.isPending ? (
            <Skeleton className="m-4 h-64" />
          ) : (
            <SortableList
              className="pb-3"
              items={cats.data ?? []}
              onReorder={(next) => {
                qc.setQueryData(commsKeys.categories(), next);
                reorderCats.mutate(next.map((c) => c.id), { onError: fail });
              }}
              renderItem={(c, handle) => (
                <div className={cn("group flex items-center border-l-2 pl-1", c.id === categoryId ? "border-brand-500 bg-brand-50" : "border-transparent hover:bg-surface-page")}>
                  <span className="opacity-0 group-hover:opacity-100 focus-within:opacity-100">{handle}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryId(c.id);
                      setSearch("");
                    }}
                    aria-current={c.id === categoryId}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-1 pr-4 text-left"
                  >
                    <CategoryTile icon={c.icon} color={c.color} />
                    <span className="min-w-0">
                      <span className={cn("block truncate text-sm", c.id === categoryId ? "font-medium text-ink" : "text-ink")}>{c.name}</span>
                      <span className="block text-xs text-ink-subtle">
                        {c.published} published{c.drafts ? ` · ${c.drafts} ${c.drafts === 1 ? "draft" : "drafts"}` : ""}
                        {!c.visible && " · hidden"}
                      </span>
                    </span>
                  </button>
                </div>
              )}
            />
          )}
        </aside>

        <section className="min-w-0">
          {category ? (
            <>
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
                <CategoryTile icon={category.icon} color={category.color} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-medium">{category.name}</h2>
                  <p className="truncate text-xs text-ink-subtle">
                    {category.description ? `${category.description} · ` : ""}
                    {category.questions} {category.questions === 1 ? "question" : "questions"}
                  </p>
                </div>
                <Button variant="outline" onClick={() => setCategoryDialog("edit")}>
                  Edit category
                </Button>
                {category.questions === 0 && (
                  <Button variant="outline" aria-label="Delete category" onClick={() => setDeletingCat(category)} className="px-3 text-danger">
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                )}
                <OptionPicker
                  label="Visibility"
                  value={category.visible ? "published" : "hidden"}
                  onChange={(v) =>
                    saveCat.mutate(
                      { id: category.id, values: { ...category, visible: v === "published" } },
                      { onSuccess: () => toast({ tone: "success", title: v === "published" ? "Category published" : "Category hidden", description: category.name }), onError: fail }
                    )
                  }
                  className="h-10 w-auto"
                  menuClassName="w-[220px]"
                  align="end"
                  options={[
                    { value: "published", label: "Published", description: "Members can see it" },
                    { value: "hidden", label: "Hidden", description: "Admin only" },
                  ]}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                <SearchInput aria-label="Search questions in this category" placeholder="Search questions in this category" value={search} onChange={(e) => setSearch(e.target.value)} wrapperClassName="w-full sm:w-auto sm:flex-1" />
                <span className="text-xs text-ink-subtle">{debounced ? "Clear the search to reorder" : "Drag to reorder how members see them"}</span>
              </div>
              {openQuestionId === NEW_QUESTION && categoryId && (
                <div className="border-t border-line bg-surface-page/40">
                  <p className="px-4 pb-1 pt-4 text-sm font-medium">New question in {category.name}</p>
                  <QuestionEditor q={null} categoryId={categoryId} onDone={() => setOpenQuestionId(null)} />
                </div>
              )}
              {qs.isPending ? (
                <Skeleton className="mx-5 mb-5 h-64" />
              ) : qs.data?.length ? (
                <SortableList
                  className="border-t border-line"
                  items={qs.data}
                  onReorder={(next) => {
                    if (debounced) return;
                    qc.setQueryData(commsKeys.questions(categoryId ?? "", debounced), next);
                    if (categoryId) reorder.mutate({ categoryId, ids: next.map((x) => x.id) }, { onError: fail });
                  }}
                  renderItem={(q, handle) => {
                    const open = openQuestionId === q.id;
                    return (
                      <div className={cn("border-b border-line", open && "bg-surface-page/40")}>
                        <div className="flex items-center gap-3 px-4 py-3">
                          {debounced ? <span className="w-4" /> : handle}
                          <button type="button" onClick={() => setOpenQuestionId(open ? null : q.id)} className="min-w-0 flex-1 text-left">
                            <span className={cn("block truncate text-sm font-medium", q.question ? "text-ink" : "text-ink-subtle")}>{q.question || "New question"}</span>
                            <span className="block text-xs text-ink-subtle">
                              {q.status === "published"
                                ? `Updated ${stamp(q.updatedAt)}${q.updatedBy ? ` by ${q.updatedBy}` : ""} · ${q.views.toLocaleString("en-NG")} views · ${q.helpful != null ? `${Math.round(q.helpful)}% helpful` : "no votes yet"}`
                                : `Not published yet · created ${stamp(q.createdAt)}`}
                            </span>
                          </button>
                          <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", q.status === "published" ? "bg-success-soft text-success" : "bg-surface-page text-ink-muted")}>
                            {q.status === "published" ? "Published" : "Draft"}
                          </span>
                          <button type="button" aria-label={open ? "Collapse" : "Expand"} aria-expanded={open} onClick={() => setOpenQuestionId(open ? null : q.id)} className="rounded-md p-1 text-ink-muted hover:bg-black/5">
                            {open ? <ChevronDown className="size-4 rotate-180" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
                          </button>
                          <DropdownMenu
                            label={`Actions for ${q.question || "new question"}`}
                            width={210}
                            triggerClassName="rounded-md p-1 text-ink-muted hover:bg-black/5"
                            trigger={<MoreVertical className="size-4" aria-hidden />}
                            items={[
                              { id: "edit", label: "Edit", icon: <Pencil className="size-4" aria-hidden />, onSelect: () => setOpenQuestionId(q.id) },
                              { id: "dup", label: "Duplicate", icon: <Copy className="size-4" aria-hidden />, onSelect: () => dup.mutate(q.id, { onSuccess: (c) => (toast({ tone: "success", title: "Duplicated", description: "Saved as a draft" }), setOpenQuestionId(c.id)), onError: fail }) },
                              {
                                id: "move",
                                label: "Move to category",
                                icon: <FolderInput className="size-4" aria-hidden />,
                                onSelect: () => {
                                  setMoving(q);
                                  setMoveTo(cats.data?.find((c) => c.id !== q.categoryId)?.id ?? "");
                                },
                              },
                              {
                                id: "publish",
                                label: q.status === "published" ? "Unpublish" : "Publish",
                                icon: q.status === "published" ? <EyeOff className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />,
                                disabled: q.status === "draft" && (q.question.trim().length < Q_MIN || !q.answer.trim()),
                                onSelect: () => togglePublish(q),
                              },
                              { id: "delete", label: "Delete", tone: "danger", divider: true, icon: <Trash2 className="size-4" aria-hidden />, onSelect: () => setDeleting(q) },
                            ]}
                          />
                        </div>
                        {open && <QuestionEditor key={`${q.id}-${q.updatedAt}`} q={q} categoryId={q.categoryId} onDone={() => setOpenQuestionId(null)} />}
                      </div>
                    );
                  }}
                />
              ) : (
                openQuestionId !== NEW_QUESTION && <p className="border-t border-line px-5 py-12 text-center text-sm text-ink-subtle">{debounced ? "No questions match." : "No questions yet. Use New question to add the first one."}</p>
              )}
            </>
          ) : (
            <Skeleton className="m-5 h-80" />
          )}
        </section>
      </Card>

      {categoryDialog && <CategoryDialog open category={categoryDialog === "edit" ? category : null} onClose={() => setCategoryDialog(null)} />}

      <DecisionDialog
        open={deleting !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Delete this question?"
        description={`${deleting?.question || "This question"} is removed from ${category?.name ?? "this category"}. This cannot be undone.`}
        confirmLabel="Delete question"
        confirmVariant="danger"
        loading={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Question deleted", description: deleting.question || "Untitled" });
              setDeleting(null);
            },
            onError: fail,
          })
        }
      />

      <DecisionDialog
        open={deletingCat !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Delete this category?"
        description={`${deletingCat?.name ?? "This category"} has no questions. Members stop seeing it straight away.`}
        confirmLabel="Delete category"
        confirmVariant="danger"
        loading={delCat.isPending}
        onCancel={() => setDeletingCat(null)}
        onConfirm={() =>
          deletingCat &&
          delCat.mutate(deletingCat.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Category deleted", description: deletingCat.name });
              setCategoryId(cats.data?.find((c) => c.id !== deletingCat.id)?.id ?? "");
              setDeletingCat(null);
            },
            onError: fail,
          })
        }
      />

      <DecisionDialog
        open={moving !== null}
        icon={<FolderInput className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title="Move to another category"
        description="It keeps its views and helpful score, and goes to the end of the new category."
        confirmLabel="Move it"
        loading={save.isPending}
        onCancel={() => setMoving(null)}
        onConfirm={() =>
          moving &&
          save.mutate(
            { id: moving.id, patch: { categoryId: moveTo } },
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Moved", description: `${moving.question} · ${cats.data?.find((c) => c.id === moveTo)?.name}` });
                setMoving(null);
              },
              onError: fail,
            }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="move-to">Category</FieldLabel>
          <Select id="move-to" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} options={(cats.data ?? []).filter((c) => c.id !== moving?.categoryId).map((c) => ({ value: c.id, label: c.name }))} />
        </div>
      </DecisionDialog>
    </div>
  );
}
