import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { learningService } from "@/services/learning.service";
import { CATEGORY_OPTIONS } from "../data/options";
import type { CourseFilters } from "../schemas/course-filters.schema";
import { CourseStatus, CreateCoursePayload, CreateSessionPayload } from "../types";
import { LearnerFilters } from "../schemas/learners-filters.schema";
import { SessionFilters } from "../schemas/session-filters.schema";

export const learningKeys = {
  all: ["learning-hub"] as const,
  overview: () => [...learningKeys.all, "overview"] as const,
  courses: (filters: CourseFilters) =>
    [...learningKeys.all, "courses", filters] as const,
  course: (id: string) => [...learningKeys.all, "course", id] as const,
  learners: (id: string, f: LearnerFilters) =>
    [...learningKeys.all, "course", id, "learners", f] as const,
  sessions: (id: string, f: SessionFilters) =>
    [...learningKeys.all, "course", id, "sessions", f] as const,
};

export function useLearningOverview() {
  return useQuery({
    queryKey: learningKeys.overview(),
    queryFn: () => learningService.overview(),
  });
}

export function useCourses(filters: CourseFilters) {
  return useQuery({
    queryKey: learningKeys.courses(filters),
    queryFn: () => learningService.listCourses(filters),
    placeholderData: keepPreviousData,
  });
}

export function useSaveCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    /** First save creates the course; later saves update it. */
    mutationFn: ({
      payload,
      id,
    }: {
      payload: CreateCoursePayload;
      id: string | null;
    }) =>
      learningService.saveCourse(payload, id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: learningKeys.all }),
  });
}
export const useCourse = (id: string) => useQuery({ queryKey: learningKeys.course(id), queryFn: () => learningService.getCourse(id) });
export const useLearners = (id: string, f: LearnerFilters) => useQuery({ queryKey: learningKeys.learners(id, f), queryFn: () => learningService.listLearners(id, f), placeholderData: keepPreviousData });
export const useCourseSessions = (id: string, f: SessionFilters) => useQuery({ queryKey: learningKeys.sessions(id, f), queryFn: () => learningService.listSessions(id, f), placeholderData: keepPreviousData });

function useInvalidatingMutation<TVars, TData>(fn: (v: TVars) => Promise<TData>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: learningKeys.all }) });
}
export const useUpdateCourse = (id: string) => useInvalidatingMutation((p: CreateCoursePayload) => learningService.saveCourse(p, id));
export const useSetCourseStatus = (id: string) => useInvalidatingMutation((s: CourseStatus) => learningService.setCourseStatus(id, s));
export const useCreateSession = () => useInvalidatingMutation((p: CreateSessionPayload) => learningService.createSession(p));
export const useSetSessionStatus = () => useInvalidatingMutation((v: { courseId: string; sessionId: string; status: 'completed' | 'cancelled'; reason?: string; notify?: boolean }) =>
  v.status === 'completed' ? learningService.endSession(v.sessionId) : learningService.cancelSession(v.sessionId, v.reason, v.notify ?? true)
);
export const useDeleteSession = () => useInvalidatingMutation((v: { courseId: string; sessionId: string }) => learningService.deleteSession(v.sessionId));

export function useDeleteCourse(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => learningService.deleteCourse(courseId),
    onSuccess: () => {
      qc.removeQueries({ queryKey: learningKeys.course(courseId) });
      // skip course-detail queries, otherwise the deleted course refetches and flashes "not found" before the redirect
      return qc.invalidateQueries({ queryKey: learningKeys.all, predicate: (q) => q.queryKey[1] !== 'course' });
    },
  });
}
/** Starts a scheduled session (tells enrolled learners) and resolves to the host's room link. */
export const useStartSession = () => useInvalidatingMutation((sessionId: string) => learningService.startSession(sessionId));
/** The host's link for a live session ("View session"). */
export const useSessionJoinLink = () => useMutation({ mutationFn: (sessionId: string) => learningService.joinLink(sessionId) });
export const useCourseCategories = () => useQuery({ queryKey: [...learningKeys.all, "categories"], queryFn: () => learningService.categories(), staleTime: 5 * 60_000 });

/** The starting category list plus every category the API reports in use (value = name). */
export function useCategoryOptions() {
  const { data } = useCourseCategories();
  const names = new Set(CATEGORY_OPTIONS.map((o) => o.value));
  return [...CATEGORY_OPTIONS, ...(data ?? []).filter((c) => !names.has(c.name)).map((c) => ({ value: c.name, label: c.name }))];
}
