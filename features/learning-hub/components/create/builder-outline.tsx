"use client";

import { ChevronRight, FileText, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SortableList } from "@/components/ui/sortable-list";
import { cn } from "@/lib/cn";
import type { ModuleDraft } from "../../types";

interface BuilderOutlineProps {
  modules: readonly ModuleDraft[];
  activeModuleId: string | null;
  invalidModuleIds: ReadonlySet<string>;
  onSelectModule: (moduleId: string) => void;
  onReorderModules: (modules: ModuleDraft[]) => void;
  onAddModule: () => void;
  onAddLesson: (moduleId: string) => void;
  onEditLesson: (moduleId: string, lessonId: string) => void;
  onAddAssessment: (moduleId: string) => void;
}

const linkButton = "rounded px-1 py-0.5 text-xs font-medium hover:underline";

export function BuilderOutline({
  modules,
  activeModuleId,
  invalidModuleIds,
  onSelectModule,
  onReorderModules,
  onAddModule,
  onAddLesson,
  onEditLesson,
  onAddAssessment,
}: BuilderOutlineProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <aside
      aria-label="Course content"
      className="rounded-card bg-white p-6 shadow-card lg:min-h-[560px]"
    >
      <h3 className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        Course content
      </h3>

      <SortableList
        className="mt-4 space-y-2"
        items={modules}
        onReorder={onReorderModules}
        renderItem={(module, handle) => {
          const index = modules.findIndex((m) => m.id === module.id);
          const active = module.id === activeModuleId;
          const open = !collapsed.has(module.id);
          return (
            <div>
              <div
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2.5",
                  active ? "bg-gray-100" : "hover:bg-gray-50",
                  invalidModuleIds.has(module.id) && "ring-1 ring-danger/50"
                )}
              >
                <button
                  type="button"
                  aria-label={open ? "Collapse module" : "Expand module"}
                  aria-expanded={open}
                  onClick={() => toggle(module.id)}
                  className="text-ink-subtle"
                >
                  <ChevronRight
                    className={cn(
                      "size-3.5 transition-transform",
                      open && "rotate-90"
                    )}
                  />
                </button>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => onSelectModule(module.id)}
                  className="min-w-0 flex-1 truncate text-left text-sm"
                >
                  Module {index + 1} ·{" "}
                  {module.title.trim() || "Untitled module"}
                </button>
                {handle}
              </div>

              {open && (
                <div className="ml-6 mt-1.5 space-y-1.5">
                  {module.lessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => onEditLesson(module.id, lesson.id)}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-ink-muted hover:bg-gray-50"
                    >
                      <FileText
                        className="size-3.5 shrink-0 text-ink-subtle"
                        aria-hidden
                      />
                      <span className="truncate">{lesson.title}</span>
                    </button>
                  ))}
                  <div className="flex flex-col items-start pl-1">
                    <button
                      type="button"
                      onClick={() => onAddLesson(module.id)}
                      className={cn(linkButton, "text-brand-500")}
                    >
                      + Add Lesson
                    </button>
                    {module.lessons.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onAddAssessment(module.id)}
                        className={cn(linkButton, "text-pink-accent")}
                      >
                        + Add Assessment
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        }}
      />

      <Button
        variant="outline"
        className="mt-3 w-full"
        leftIcon={<Plus className="size-4" aria-hidden />}
        onClick={onAddModule}
      >
        Add module
      </Button>
    </aside>
  );
}
