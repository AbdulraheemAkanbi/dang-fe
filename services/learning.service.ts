import type { CourseFilters } from "@/features/learning-hub/schemas/course-filters.schema";
import type { LearnerFilters } from "@/features/learning-hub/schemas/learners-filters.schema";
import type { SessionFilters } from "@/features/learning-hub/schemas/session-filters.schema";
import type {
  CourseDetail,
  CourseModule,
  CourseSessionStatus,
  CreateCoursePayload,
  CreateSessionPayload,
  LessonDraft,
  ModuleDraft,
} from "@/features/learning-hub/types";
import { http } from "./core/http-client";
import {
  categoriesSchema,
  courseDetailSchema,
  courseListSchema,
  joinLinkSchema,
  learnerListSchema,
  LESSON_TYPE_CODE,
  minutesOf,
  overviewSchema,
  SESSION_STATUS_CODE,
  sessionListSchema,
  sessionSchema,
  structureSchema,
  TIER_CODE,
} from "./contracts/learning.contract";
import { uploadsService } from "./uploads.service";

/**
 * `/admin/learning/*`. The course wizard edits a whole course locally (details, modules,
 * lessons) and saves it in one go; the API saves each piece on its own, so `saveCourse`
 * reconciles the draft with what the server holds: create, update, delete, then reorder.
 */

const BASE = "/admin/learning";
const enc = encodeURIComponent;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function detailsBody(p: CreateCoursePayload) {
  const paid = p.pricing.kind === "paid";
  return {
    title: p.title.trim(),
    description: p.description.trim(),
    category: p.categoryId ?? undefined,
    isFree: !paid,
    priceMinorUnits: p.pricing.kind === "paid" ? Math.round(p.pricing.amount * 100) : 0,
    currency: p.pricing.kind === "paid" ? p.pricing.currency : undefined,
    whatYoullLearn: p.learningObjectives,
    requirements: p.requirements,
    durationMinutes: minutesOf(p.estimatedDuration),
    certificateEnabled: p.issuesCertificate,
    instructorName: p.instructorName.trim() || undefined,
    minTier: TIER_CODE[p.accessTier],
  };
}

async function lessonBody(l: LessonDraft, saved?: CourseModule["lessons"][number]) {
  const videoUploadId = l.type !== "text" && l.video ? await uploadsService.upload(l.video, "COURSE_VIDEO") : undefined;
  const kept = (saved?.resources ?? []).filter((r) => (l.existingResources ?? []).includes(r.name)).map((r) => ({ id: r.id, title: r.name }));
  const added = [];
  for (const f of l.resources) added.push({ uploadId: await uploadsService.upload(f, "COURSE_RESOURCE"), title: f.name.slice(0, 150) });
  const hadVideo = Boolean(saved?.videoName);
  return {
    title: l.title.trim(),
    type: LESSON_TYPE_CODE[l.type],
    content: l.type === "video" ? "" : l.content,
    videoUploadId,
    durationMinutes: minutesOf(l.estimatedDuration),
    resources: [...kept, ...added],
    removeVideo: hadVideo && !videoUploadId && (l.type === "text" || !l.existingVideoName) ? true : undefined,
  };
}

const newIds = (before: Set<string>, after: { id: string }[]) => after.map((x) => x.id).filter((id) => !before.has(id));

/** Brings the server's modules and lessons in line with the wizard's draft. */
async function syncStructure(courseId: string, draft: ModuleDraft[], server: CourseModule[]) {
  let structure = server;
  const known = new Set(server.map((m) => m.id));
  const savedLessons = new Map(server.flatMap((m) => m.lessons.map((l) => [l.id, { ...l, moduleId: m.id }] as const)));
  const keptLessons = new Set(draft.flatMap((m) => m.lessons.map((l) => l.id)).filter((id) => savedLessons.has(id)));

  // Lessons that leave a module that is about to be deleted must move first, so delete modules last.
  const moduleIds: string[] = [];
  for (const m of draft) {
    const title = m.title.trim() || "Untitled module";
    if (known.has(m.id)) {
      const old = server.find((x) => x.id === m.id)!;
      if (old.title !== title || old.description !== m.description) await http.patch(`${BASE}/modules/${enc(m.id)}`, { body: { title, description: m.description } });
      moduleIds.push(m.id);
    } else {
      const before = new Set(structure.map((x) => x.id));
      structure = await http.post(`${BASE}/courses/${enc(courseId)}/modules`, { body: { title, description: m.description || undefined }, schema: structureSchema });
      const id = newIds(before, structure)[0];
      if (!id) throw new Error(`The server didn’t return the new module “${title}”.`);
      moduleIds.push(id);
    }
  }

  // Lessons: delete the dropped ones, update or move the kept ones, add the new ones.
  for (const [id] of savedLessons) if (!keptLessons.has(id)) await http.delete(`${BASE}/lessons/${enc(id)}`);
  for (const [i, m] of draft.entries()) {
    const moduleId = moduleIds[i]!;
    const order: string[] = [];
    for (const l of m.lessons) {
      const saved = savedLessons.get(l.id);
      if (saved) {
        const b = await lessonBody(l, saved);
        const changed =
          saved.moduleId !== moduleId ||
          b.videoUploadId ||
          b.removeVideo ||
          l.resources.length > 0 ||
          !same(
            { t: saved.title, ty: saved.type, c: saved.content, d: saved.estimatedDuration, r: saved.resourceNames },
            { t: b.title, ty: l.type, c: b.content, d: l.estimatedDuration, r: l.existingResources ?? [] }
          );
        if (changed) await http.patch(`${BASE}/lessons/${enc(l.id)}`, { body: { ...b, moduleId: saved.moduleId !== moduleId ? moduleId : undefined } });
        order.push(l.id);
      } else {
        const before = new Set(structure.flatMap((x) => x.lessons.map((y) => y.id)));
        structure = await http.post(`${BASE}/modules/${enc(moduleId)}/lessons`, { body: await lessonBody(l), schema: structureSchema });
        const id = newIds(before, structure.flatMap((x) => x.lessons))[0];
        if (id) order.push(id);
      }
    }
    const current = structure.find((x) => x.id === moduleId)?.lessons.map((x) => x.id);
    if (order.length > 1 && (!current || !same(current, order))) await http.put(`${BASE}/modules/${enc(moduleId)}/lessons/order`, { body: { ids: order } });
  }

  for (const m of server) if (!moduleIds.includes(m.id)) await http.delete(`${BASE}/modules/${enc(m.id)}`);
  const serverOrder = structure.map((m) => m.id).filter((id) => moduleIds.includes(id));
  if (moduleIds.length > 1 && !same(serverOrder, moduleIds)) await http.put(`${BASE}/courses/${enc(courseId)}/modules/order`, { body: { ids: moduleIds } });
}

export const learningService = {
  overview: () => http.get(`${BASE}/overview`, { schema: overviewSchema }),
  categories: () => http.get(`${BASE}/categories`, { schema: categoriesSchema }),

  listCourses: (f: CourseFilters) =>
    http.get(`${BASE}/courses`, {
      query: {
        page: f.page,
        pageSize: f.pageSize,
        q: f.search.trim() || undefined,
        status: f.status ? f.status.toUpperCase() : undefined,
        category: f.category || undefined,
        minTier: f.accessTier ? TIER_CODE[f.accessTier] : undefined,
      },
      schema: courseListSchema,
    }),

  getCourse: (id: string) => http.get(`${BASE}/courses/${enc(id)}`, { schema: courseDetailSchema }),

  /** Creates (no id) or updates the course, then its modules and lessons, then publishes if asked. */
  async saveCourse(payload: CreateCoursePayload, id: string | null): Promise<CourseDetail> {
    const coverUploadId = payload.coverImage ? await uploadsService.upload(payload.coverImage, "COURSE_COVER") : undefined;
    const details = { ...detailsBody(payload), coverUploadId };
    let course: CourseDetail;
    if (id) {
      await http.patch(`${BASE}/courses/${enc(id)}`, { body: details });
      course = await learningService.getCourse(id);
    } else {
      course = await http.post(`${BASE}/courses`, { body: details, schema: courseDetailSchema });
      if (!course.id) throw new Error("The server didn’t return the new course.");
    }
    if (payload.modules.length > 0 || course.modules.length > 0) {
      await syncStructure(course.id, payload.modules, course.modules);
    }
    if (payload.status === "published" && course.status !== "published") await http.post(`${BASE}/courses/${enc(course.id)}/publish`);
    return learningService.getCourse(course.id);
  },

  setCourseStatus: (id: string, status: "published" | "draft") => http.post(`${BASE}/courses/${enc(id)}/${status === "published" ? "publish" : "unpublish"}`),
  deleteCourse: (id: string) => http.delete(`${BASE}/courses/${enc(id)}`),

  listLearners: (courseId: string | null, f: LearnerFilters) =>
    http.get(courseId ? `${BASE}/courses/${enc(courseId)}/learners` : `${BASE}/learners`, {
      query: { page: f.page, pageSize: f.pageSize, q: f.search.trim() || undefined, status: f.status || undefined, tier: f.tier ? TIER_CODE[f.tier] : undefined },
      schema: learnerListSchema,
    }),

  listSessions: (courseId: string | null, f: SessionFilters) =>
    http.get(courseId ? `${BASE}/courses/${enc(courseId)}/live-sessions` : `${BASE}/live-sessions`, {
      query: {
        page: f.page,
        pageSize: f.pageSize,
        q: f.search.trim() || undefined,
        status: f.status ? SESSION_STATUS_CODE[f.status as CourseSessionStatus] : undefined,
        from: f.startDate || undefined,
      },
      schema: sessionListSchema,
    }),

  createSession: (p: CreateSessionPayload) =>
    http.post(`${BASE}/courses/${enc(p.courseId)}/live-sessions`, {
      body: { title: p.title.trim(), description: p.description.trim() || undefined, startsAt: p.startsAt, durationMinutes: p.durationMins, timezone: p.timeZone },
      schema: sessionSchema,
    }),
  endSession: (id: string) => http.post(`${BASE}/live-sessions/${enc(id)}/end`),
  cancelSession: (id: string, reason?: string, notifyLearners = true) =>
    http.post(`${BASE}/live-sessions/${enc(id)}/cancel`, { body: { reason: reason?.trim() || undefined, notifyLearners } }),
  deleteSession: (id: string) => http.delete(`${BASE}/live-sessions/${enc(id)}`),
  /** Opens the room, tells enrolled learners, returns the host's link. */
  startSession: (id: string) => http.post(`${BASE}/live-sessions/${enc(id)}/start`, { schema: joinLinkSchema }),
  joinLink: (id: string) => http.get(`${BASE}/live-sessions/${enc(id)}/join`, { schema: joinLinkSchema }),
};
