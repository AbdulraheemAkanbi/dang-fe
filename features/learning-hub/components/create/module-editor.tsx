"use client";

import { X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { SortableList } from "@/components/ui/sortable-list";
import { LESSON_TYPE_LABELS } from "../../schemas/lesson.schema";
import type { LessonDraft, ModuleDraft } from "../../types";
import { CourseThumbnail } from "../course-thumbnail";

interface ModuleEditorProps {
  module: ModuleDraft;
  index: number;
  showErrors: boolean;
  onChange: (
    patch: Partial<Pick<ModuleDraft, "title" | "description">>
  ) => void;
  onAddLesson: () => void;
  onEditLesson: (lessonId: string) => void;
  onRemoveLesson: (lessonId: string) => void;
  onReorderLessons: (lessons: LessonDraft[]) => void;
}

export function ModuleEditor({
  module,
  index,
  showErrors,
  onChange,
  onAddLesson,
  onEditLesson,
  onRemoveLesson,
  onReorderLessons,
}: ModuleEditorProps) {
  const titleError =
    showErrors && !module.title.trim() ? "Module title is required" : undefined;
  const lessonsError =
    showErrors && module.lessons.length === 0
      ? "Add at least one lesson to this module"
      : undefined;

  return (
    <Card className="p-6">
      <h2 className="font-heading text-xl font-medium">Module {index + 1}</h2>
      <p className="mt-2 text-sm text-ink-muted">
        Define the module title and structure, then add lessons and an optional
        assessment.
      </p>

      <div className="mt-6 space-y-5">
        <FormField label="Module Title" required error={titleError}>
          {({ invalid, ...aria }) => (
            <Input
              value={module.title}
              onChange={(e) => onChange({ title: e.target.value })}
              invalid={invalid}
              placeholder="e.g. Money basics"
              {...aria}
            />
          )}
        </FormField>

        <FormField label="Description" optional>
          {({ invalid, ...aria }) => (
            <Textarea
              rows={3}
              value={module.description}
              onChange={(e) => onChange({ description: e.target.value })}
              invalid={invalid}
              placeholder="Briefly describe what learners will cover in this module."
              {...aria}
            />
          )}
        </FormField>

        <section
          aria-label="Lessons"
          className={`overflow-hidden rounded-lg border ${
            lessonsError ? "border-danger" : "border-line"
          }`}
        >
          <h3 className="bg-surface-page px-5 py-4 text-sm font-medium">
            Lessons{" "}
            <span className="font-normal text-ink-subtle">
              ({module.lessons.length})
            </span>
          </h3>

          <SortableList
            items={module.lessons}
            onReorder={onReorderLessons}
            className="divide-y divide-line border-t border-line bg-white"
            renderItem={(lesson, handle) => (
              <div className="flex items-center gap-3 px-4 py-3">
                {handle}
                <CourseThumbnail
                  src="/images/course-thumb.png"
                  className="size-11"
                />
                <button
                  type="button"
                  onClick={() => onEditLesson(lesson.id)}
                  className="min-w-0 flex-1 truncate text-left text-sm hover:underline"
                >
                  {lesson.title}
                </button>
                <span className="shrink-0 text-xs text-ink-subtle">
                  {LESSON_TYPE_LABELS[lesson.type]}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${lesson.title}`}
                  onClick={() => onRemoveLesson(lesson.id)}
                  className="text-danger/80 hover:text-danger"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}
          />

          <div className="border-t border-line bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onAddLesson}
              className="text-sm font-medium text-brand-500 hover:underline"
            >
              + Add Lesson
            </button>
          </div>
        </section>
        {lessonsError && (
          <p className="-mt-3 text-xs text-danger">{lessonsError}</p>
        )}
      </div>
    </Card>
  );
}
