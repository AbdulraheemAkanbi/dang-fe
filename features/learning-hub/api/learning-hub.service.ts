import { apiRequest, isMockMode } from "@/lib/api-client";
import { toYmd } from "@/lib/format";
import type { Paginated } from "@/types/common";
import { CATEGORIES, INSTRUCTORS } from "../data/options";
import {
  courseStore,
  getMockCourseDetail,
  getMockLearners,
  getMockSessions,
  overviewMock,
  removeMockCourse,
  saveMockCourseDetail,
  sessionStore,
} from "../data/mock";
import type { CourseFilters } from "../schemas/course-filters.schema";
import type { LearnerFilters } from "../schemas/learners-filters.schema";
import type { SessionFilters } from "../schemas/session-filters.schema";
import type {
  Course,
  CourseDetail,
  CourseModule,
  CourseSession,
  CourseSessionStatus,
  CourseStatus,
  CreateCoursePayload,
  CreateSessionPayload,
  Learner,
  LearningOverview,
  ModuleDraft,
} from "../types";

const delay = (ms = 450): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
const notFound = (what: string): Error => new Error(`${what} not found`);

function paginate<T>(
  rows: readonly T[],
  page: number,
  pageSize: number
): Paginated<T> {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize),
    page: current,
    pageSize,
    totalItems: rows.length,
    totalPages,
  };
}

/**
 * Data access for the Learning Hub. With `NEXT_PUBLIC_API_URL` unset it serves typed mock data;
 * otherwise it calls the NestJS API. NOTE: the `/learning/*` endpoints below are assumed —
 * the TSD (§4) only specifies `/events` and `PATCH /learning/progress`. Align once the API is final.
 */
export const learningHubService = {
  async getOverview(): Promise<LearningOverview> {
    if (!isMockMode) return apiRequest<LearningOverview>("/learning/overview");
    await delay();
    return overviewMock;
  },

  async listCourses(filters: CourseFilters): Promise<Paginated<Course>> {
    if (!isMockMode)
      return apiRequest<Paginated<Course>>("/learning/courses", {
        query: filters,
      });
    await delay(350);

    const q = filters.search.toLowerCase();
    const matches = courseStore.filter(
      (c) =>
        (!q || c.title.toLowerCase().includes(q)) &&
        (!filters.category || c.category.id === filters.category) &&
        (!filters.instructor || c.instructor.id === filters.instructor) &&
        (!filters.accessTier || c.accessTier === filters.accessTier) &&
        (!filters.price ||
          (filters.price === "free") === (c.pricing.kind === "free")) &&
        (!filters.status || c.status === filters.status)
    );
    return paginate(matches, filters.page, filters.pageSize);
  },

  async createCourse(payload: CreateCoursePayload): Promise<Course> {
    if (!isMockMode) return postCourse(payload);
    await delay(600);
    const course = toMockCourse(payload, `course-${Date.now()}`);
    courseStore.unshift(course);
    saveMockCourseDetail(toMockDetail(payload, course));
    return course;
  },

  /* ───────── Course details ───────── */

  async getCourse(id: string): Promise<CourseDetail> {
    if (!isMockMode) return apiRequest<CourseDetail>(`/learning/courses/${id}`);
    await delay(350);
    const course = getMockCourseDetail(id);
    if (!course) throw notFound("Course");
    return course;
  },

  async updateCourse(
    id: string,
    payload: CreateCoursePayload
  ): Promise<CourseDetail> {
    if (!isMockMode) return patchCourse(id, payload);
    await delay(600);
    const index = courseStore.findIndex((c) => c.id === id);
    const existing = courseStore[index];
    if (!existing) throw notFound("Course");
    const previous = getMockCourseDetail(id);
    const course: Course = {
      ...toMockCourse(payload, id),
      instructor: existing.instructor,
      accessTier: existing.accessTier,
      enrolled: existing.enrolled,
      completionRate: existing.completionRate,
    };
    courseStore[index] = course;
    const detail = toMockDetail(payload, course, previous ?? undefined);
    saveMockCourseDetail(detail);
    return detail;
  },

  async setCourseStatus(id: string, status: CourseStatus): Promise<void> {
    if (!isMockMode) {
      await apiRequest<unknown>(`/learning/courses/${id}`, {
        method: "PATCH",
        body: { status },
      });
      return;
    }
    await delay(400);
    const listed = courseStore.find((c) => c.id === id);
    if (!listed) throw notFound("Course");
    listed.status = status;
    listed.updatedAt = new Date().toISOString();
  },

  async deleteCourse(id: string): Promise<void> {
    if (!isMockMode) {
      await apiRequest<unknown>(`/learning/courses/${id}`, {
        method: "DELETE",
      });
      return;
    }
    await delay(450);
    if (!removeMockCourse(id)) throw notFound("Course");
  },

  /* ───────── Learners ───────── */

  async listLearners(
    courseId: string,
    filters: LearnerFilters
  ): Promise<Paginated<Learner>> {
    if (!isMockMode) {
      return apiRequest<Paginated<Learner>>(
        `/learning/courses/${courseId}/learners`,
        { query: filters }
      );
    }
    await delay(300);
    const q = filters.search.toLowerCase();
    const rows = getMockLearners(courseId).filter(
      (l) =>
        (!q ||
          l.name.toLowerCase().includes(q) ||
          l.username.toLowerCase().includes(q)) &&
        (!filters.status || l.status === filters.status) &&
        (!filters.tier || l.tier === filters.tier) &&
        (!filters.enrolledOn || toYmd(l.enrolledAt) === filters.enrolledOn)
    );
    return paginate(rows, filters.page, filters.pageSize);
  },

  /* ───────── Live sessions ───────── */

  async listSessions(
    courseId: string,
    filters: SessionFilters
  ): Promise<Paginated<CourseSession>> {
    if (!isMockMode) {
      return apiRequest<Paginated<CourseSession>>(
        `/learning/courses/${courseId}/sessions`,
        { query: filters }
      );
    }
    await delay(300);
    const course = courseStore.find((c) => c.id === courseId);
    const q = filters.search.toLowerCase();
    const rows = getMockSessions(courseId, course?.title ?? "").filter(
      (s) =>
        (!q ||
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)) &&
        (!filters.status || s.status === filters.status) &&
        (!filters.startDate || toYmd(s.startsAt) === filters.startDate)
    );
    return paginate(rows, filters.page, filters.pageSize);
  },

  /** TSD §4: `POST /events` creates the event and its Daily.co room. */
  async createSession(payload: CreateSessionPayload): Promise<CourseSession> {
    if (!isMockMode) {
      return apiRequest<CourseSession>("/events", {
        method: "POST",
        body: {
          title: payload.title,
          description: payload.description,
          scheduled_at: payload.startsAt,
          duration_mins: payload.durationMins,
          tier_required: payload.requiredTier,
          max_participants: payload.participantLimit,
          course_id: payload.courseId, // assumed field — confirm with backend
        },
      });
    }
    await delay(500);
    const course = courseStore.find((c) => c.id === payload.courseId);
    const list = getMockSessions(payload.courseId, course?.title ?? "");
    const session: CourseSession = {
      id: `${payload.courseId}-session-${Date.now()}`,
      courseId: payload.courseId,
      title: payload.title,
      description: payload.description,
      courseTitle: course?.title ?? "",
      startsAt: payload.startsAt,
      durationMins: payload.durationMins,
      status: "scheduled",
      requiredTier: payload.requiredTier,
      participantLimit: payload.participantLimit,
    };
    list.unshift(session);
    return session;
  },

  /** End (live → completed) or cancel (scheduled → cancelled). Endpoint shape is assumed. */
  async setSessionStatus(
    courseId: string,
    sessionId: string,
    status: Extract<CourseSessionStatus, "completed" | "cancelled">
  ): Promise<void> {
    if (!isMockMode) {
      await apiRequest<unknown>(`/events/${sessionId}`, {
        method: "PATCH",
        body: { status },
      });
      return;
    }
    await delay(400);
    const session = sessionStore.get(courseId)?.find((s) => s.id === sessionId);
    if (!session) throw notFound("Session");
    session.status = status;
  },

  async deleteSession(courseId: string, sessionId: string): Promise<void> {
    if (!isMockMode) {
      await apiRequest<unknown>(`/events/${sessionId}`, { method: "DELETE" });
      return;
    }
    await delay(400);
    const list = sessionStore.get(courseId);
    const index = list?.findIndex((s) => s.id === sessionId) ?? -1;
    if (!list || index === -1) throw notFound("Session");
    list.splice(index, 1);
  },
};

/* Real API: files (cover, videos, resources) must be uploaded via presigned URLs first (TSD §2.1 step 4),
   then their keys sent here. Left as a TODO until the upload endpoints exist. */
const withoutFiles = (payload: CreateCoursePayload) => ({
  ...payload,
  coverImage: undefined,
  modules: payload.modules.map((m) => ({
    ...m,
    lessons: m.lessons.map((l) => ({
      ...l,
      video: undefined,
      resources: undefined,
    })),
  })),
});
const postCourse = (payload: CreateCoursePayload) =>
  apiRequest<Course>("/learning/courses", {
    method: "POST",
    body: withoutFiles(payload),
  });
const patchCourse = (id: string, payload: CreateCoursePayload) =>
  apiRequest<CourseDetail>(`/learning/courses/${id}`, {
    method: "PATCH",
    body: withoutFiles(payload),
  });

function toMockCourse(payload: CreateCoursePayload, id: string): Course {
  const category = CATEGORIES.find((c) => c.id === payload.categoryId) ?? {
    id: "uncategorised",
    name: "Uncategorised",
  };
  return {
    id,
    title: payload.title,
    thumbnailUrl: "/images/course-thumb.png",
    category,
    instructor: INSTRUCTORS[0] ?? { id: "unknown", name: "Unknown" },
    accessTier: "free",
    pricing: payload.pricing,
    enrolled: 0,
    completionRate: 0,
    updatedAt: new Date().toISOString(),
    status: payload.status,
  };
}

const toCourseModules = (modules: readonly ModuleDraft[]): CourseModule[] =>
  modules.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    lessons: m.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      type: l.type,
      estimatedDuration: l.estimatedDuration,
      content: l.content,
      videoName: l.video?.name ?? l.existingVideoName ?? null,
      resourceNames: [
        ...(l.existingResources ?? []),
        ...l.resources.map((f) => f.name),
      ],
    })),
  }));

function toMockDetail(
  payload: CreateCoursePayload,
  course: Course,
  previous?: CourseDetail
): CourseDetail {
  return {
    ...course,
    courseCode:
      previous?.courseCode ?? `TLK-COURSE-${String(Date.now()).slice(-3)}`,
    description: payload.description,
    coverUrl: payload.coverImage
      ? URL.createObjectURL(payload.coverImage)
      : previous?.coverUrl ?? "/images/course-cover.jpg",
    learningObjectives: payload.learningObjectives,
    requirements: payload.requirements,
    estimatedDuration: payload.estimatedDuration,
    issuesCertificate: payload.issuesCertificate,
    certificatesIssued: previous?.certificatesIssued ?? 0,
    modules: toCourseModules(payload.modules),
  };
}
