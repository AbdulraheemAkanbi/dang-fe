import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { learningHubService } from "../api/learning-hub.service";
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
    queryFn: () => learningHubService.getOverview(),
  });
}

export function useCourses(filters: CourseFilters) {
  return useQuery({
    queryKey: learningKeys.courses(filters),
    queryFn: () => learningHubService.listCourses(filters),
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
      id
        ? learningHubService.updateCourse(id, payload)
        : learningHubService.createCourse(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: learningKeys.all }),
  });
}
export const useCourse = (id: string) => useQuery({ queryKey: learningKeys.course(id), queryFn: () => learningHubService.getCourse(id) });
export const useLearners = (id: string, f: LearnerFilters) => useQuery({ queryKey: learningKeys.learners(id, f), queryFn: () => learningHubService.listLearners(id, f), placeholderData: keepPreviousData });
export const useCourseSessions = (id: string, f: SessionFilters) => useQuery({ queryKey: learningKeys.sessions(id, f), queryFn: () => learningHubService.listSessions(id, f), placeholderData: keepPreviousData });

function useInvalidatingMutation<TVars, TData>(fn: (v: TVars) => Promise<TData>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: learningKeys.all }) });
}
export const useUpdateCourse = (id: string) => useInvalidatingMutation((p: CreateCoursePayload) => learningHubService.updateCourse(id, p));
export const useSetCourseStatus = (id: string) => useInvalidatingMutation((s: CourseStatus) => learningHubService.setCourseStatus(id, s));
export const useCreateSession = () => useInvalidatingMutation((p: CreateSessionPayload) => learningHubService.createSession(p));
export const useSetSessionStatus = () => useInvalidatingMutation((v: { courseId: string; sessionId: string; status: 'completed' | 'cancelled' }) => learningHubService.setSessionStatus(v.courseId, v.sessionId, v.status));
export const useDeleteSession = () => useInvalidatingMutation((v: { courseId: string; sessionId: string }) => learningHubService.deleteSession(v.courseId, v.sessionId));

export function useDeleteCourse(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => learningHubService.deleteCourse(courseId),
    onSuccess: () => {
      qc.removeQueries({ queryKey: learningKeys.course(courseId) });
      // skip course-detail queries, otherwise the deleted course refetches and flashes "not found" before the redirect
      return qc.invalidateQueries({ queryKey: learningKeys.all, predicate: (q) => q.queryKey[1] !== 'course' });
    },
  });
}