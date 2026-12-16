"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { DecisionDialog } from "@/components/ui/decision-dialog";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useCourseDraftStore } from "../../hooks/use-course-draft-store";
import { useSaveCourse } from "../../hooks/use-learning-hub";
import { toCreateCoursePayload } from "../../schemas/course-details.schema";
import { getBuilderIssues } from "../../schemas/lesson.schema";
import { BuilderOutline } from "./builder-outline";
import { LessonDrawer } from "./lesson-drawer";
import { ModuleEditor } from "./module-editor";

interface LessonTarget {
  moduleId: string;
  /** `null` = creating a new lesson. */
  lessonId: string | null;
}

export function CourseBuilderScreen() {
  const router = useRouter();
  const pushToast = useToastStore((s) => s.push);
  const store = useCourseDraftStore();
  const { details, modules, activeModuleId, draftCourseId } = store;
  const saveCourse = useSaveCourse();

  const [showErrors, setShowErrors] = useState(false);
  const [target, setTarget] = useState<LessonTarget | null>(null);
  const [deletingLesson, setDeletingLesson] = useState<{ moduleId: string; id: string; title: string } | null>(null);

  // Memory-only wizard state: a refresh sends you back to step 1.
  useEffect(() => {
    if (!details) router.replace("/learning-hub/courses/new");
    else store.ensureModule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details, router]);

  const issues = useMemo(() => getBuilderIssues(modules), [modules]);
  const invalidModuleIds = useMemo(
    () => new Set(showErrors ? issues.map((i) => i.moduleId) : []),
    [issues, showErrors]
  );

  const activeIndex = Math.max(
    0,
    modules.findIndex((m) => m.id === activeModuleId)
  );
  const activeModule = modules[activeIndex];
  const editingLesson = target?.lessonId
    ? modules
        .find((m) => m.id === target.moduleId)
        ?.lessons.find((l) => l.id === target.lessonId) ?? null
    : null;

  if (!details || !activeModule) return null;

  const openLesson = (moduleId: string, lessonId: string | null) => {
    store.setActiveModule(moduleId);
    setTarget({ moduleId, lessonId });
  };

  const saveDraft = async () => {
    try {
      const course = await saveCourse.mutateAsync({
        payload: toCreateCoursePayload(details, "draft", modules),
        id: draftCourseId,
      });
      store.adoptSaved(course);
      pushToast({
        tone: "success",
        title: "Draft saved",
        description: `“${details.title}” was saved as a draft.`,
      });
    } catch (e) {
      pushToast({
        tone: "error",
        title: "Couldn’t save draft",
        description: errorMessage(e),
      });
    }
  };

  const review = () => {
    if (issues.length > 0) {
      setShowErrors(true);
      const first = issues[0];
      if (first?.moduleId) store.setActiveModule(first.moduleId);
      pushToast({
        tone: "error",
        title: "Finish your course content",
        description: first?.message ?? "",
      });
      return;
    }
    router.push("/learning-hub/courses/new/review");
  };

  return (
    <div>
      <h2 className="font-heading text-lg font-medium">Course Builder</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Create tailored courses for the community
      </p>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(260px,320px)_1fr]">
        <BuilderOutline
          modules={modules}
          activeModuleId={activeModule.id}
          invalidModuleIds={invalidModuleIds}
          onSelectModule={store.setActiveModule}
          onReorderModules={store.reorderModules}
          onAddModule={store.addModule}
          onAddLesson={(moduleId) => openLesson(moduleId, null)}
          onEditLesson={openLesson}
        />
        <ModuleEditor
          key={activeModule.id}
          module={activeModule}
          index={activeIndex}
          showErrors={showErrors}
          onChange={(patch) => store.updateModule(activeModule.id, patch)}
          onAddLesson={() => openLesson(activeModule.id, null)}
          onEditLesson={(lessonId) => openLesson(activeModule.id, lessonId)}
          onRemoveLesson={(lessonId) => {
            const lesson = activeModule.lessons.find((l) => l.id === lessonId);
            if (lesson) setDeletingLesson({ moduleId: activeModule.id, id: lesson.id, title: lesson.title });
          }}
          onReorderLessons={(lessons) =>
            store.reorderLessons(activeModule.id, lessons)
          }
        />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <LinkButton href="/learning-hub/courses/new" variant="outline">
          Back
        </LinkButton>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => void saveDraft()}
            loading={saveCourse.isPending}
          >
            Save Draft
          </Button>
          <Button onClick={review}>Review</Button>
        </div>
      </div>

      <LessonDrawer
        open={target !== null}
        lesson={editingLesson}
        onClose={() => setTarget(null)}
        onSave={(lesson) => {
          if (target) store.saveLesson(target.moduleId, lesson);
          setTarget(null);
        }}
      />

      <DecisionDialog
        open={deletingLesson !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Delete this lesson?"
        description={`${deletingLesson?.title ?? "This lesson"} is removed from the module, along with its video and text. This cannot be undone.`}
        confirmLabel="Delete lesson"
        confirmVariant="danger"
        onCancel={() => setDeletingLesson(null)}
        onConfirm={() => {
          if (!deletingLesson) return;
          store.removeLesson(deletingLesson.moduleId, deletingLesson.id);
          pushToast({ tone: "success", title: "Lesson deleted", description: deletingLesson.title });
          setDeletingLesson(null);
        }}
      />
    </div>
  );
}
