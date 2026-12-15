import { create } from "zustand";
import { createId } from "@/lib/id";
import type { CourseDetailsFormValues } from "../schemas/course-details.schema";
import {
  toCourseDetailsFormValues,
  toModuleDrafts,
} from "../schemas/course-hydration";
import type {
  CourseDetail,
  CourseStatus,
  LessonDraft,
  ModuleDraft,
} from "../types";

interface EditingState {
  courseId: string;
  /** Status when editing began; decides whether "Save Draft" makes sense. */
  status: CourseStatus;
  coverUrl: string;
}

interface CourseDraftState {
  details: CourseDetailsFormValues | null;
  modules: ModuleDraft[];
  activeModuleId: string | null;
  /** Set after the first save so later saves update the same course instead of duplicating it. */
  draftCourseId: string | null;
  /** Non-null while editing an existing course (vs. creating a new one). */
  editing: EditingState | null;

  setDetails: (details: CourseDetailsFormValues) => void;
  setDraftCourseId: (id: string) => void;
  /** After a save: take the server's ids (and saved files) so the next save updates instead of duplicating. */
  adoptSaved: (course: CourseDetail) => void;
  startEditing: (course: CourseDetail) => void;
  reset: () => void;

  ensureModule: () => void;
  addModule: () => void;
  updateModule: (
    id: string,
    patch: Partial<Pick<ModuleDraft, "title" | "description">>
  ) => void;
  reorderModules: (modules: ModuleDraft[]) => void;
  setActiveModule: (id: string) => void;

  saveLesson: (moduleId: string, lesson: LessonDraft) => void;
  removeLesson: (moduleId: string, lessonId: string) => void;
  reorderLessons: (moduleId: string, lessons: LessonDraft[]) => void;
}

const emptyModule = (): ModuleDraft => ({
  id: createId(),
  title: "",
  description: "",
  lessons: [],
});

const initial = {
  details: null,
  activeModuleId: null,
  draftCourseId: null,
  editing: null,
} as const;

/** Holds wizard state across the three create/edit steps (details → builder → review). */
export const useCourseDraftStore = create<CourseDraftState>((set) => {
  const editModule = (id: string, fn: (m: ModuleDraft) => ModuleDraft) =>
    set((s) => ({ modules: s.modules.map((m) => (m.id === id ? fn(m) : m)) }));

  return {
    ...initial,
    modules: [],

    setDetails: (details) => set({ details }),
    setDraftCourseId: (draftCourseId) => set({ draftCourseId }),
    adoptSaved: (course) =>
      set((s) => {
        const index = Math.max(0, s.modules.findIndex((m) => m.id === s.activeModuleId));
        const modules = course.modules.length ? toModuleDrafts(course.modules) : s.modules;
        return { draftCourseId: course.id, modules, activeModuleId: modules[index]?.id ?? modules[0]?.id ?? null };
      }),
    reset: () => set({ ...initial, modules: [] }),

    startEditing: (course) => {
      const modules = toModuleDrafts(course.modules);
      set({
        details: toCourseDetailsFormValues(course),
        modules,
        activeModuleId: modules[0]?.id ?? null,
        draftCourseId: course.id,
        editing: {
          courseId: course.id,
          status: course.status,
          coverUrl: course.coverUrl,
        },
      });
    },

    ensureModule: () =>
      set((s) => {
        if (s.modules.length > 0)
          return s.activeModuleId
            ? s
            : { activeModuleId: s.modules[0]?.id ?? null };
        const first = emptyModule();
        return { modules: [first], activeModuleId: first.id };
      }),
    addModule: () =>
      set((s) => {
        const next = emptyModule();
        return { modules: [...s.modules, next], activeModuleId: next.id };
      }),
    updateModule: (id, patch) => editModule(id, (m) => ({ ...m, ...patch })),
    reorderModules: (modules) => set({ modules }),
    setActiveModule: (activeModuleId) => set({ activeModuleId }),

    saveLesson: (moduleId, lesson) =>
      editModule(moduleId, (m) => {
        const exists = m.lessons.some((l) => l.id === lesson.id);
        return {
          ...m,
          lessons: exists
            ? m.lessons.map((l) => (l.id === lesson.id ? lesson : l))
            : [...m.lessons, lesson],
        };
      }),
    removeLesson: (moduleId, lessonId) =>
      editModule(moduleId, (m) => ({
        ...m,
        lessons: m.lessons.filter((l) => l.id !== lessonId),
      })),
    reorderLessons: (moduleId, lessons) =>
      editModule(moduleId, (m) => ({ ...m, lessons })),
  };
});
