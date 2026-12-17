import { z } from "zod";
import type {
  Course,
  CourseDetail,
  CourseLesson,
  CourseModule,
  CourseSession,
  CourseSessionStatus,
  CourseTier,
  Learner,
  LearnerStatus,
  LearningOverview,
  LessonType,
  NamedRef,
  StatMetric,
} from "@/features/learning-hub/types";
import type { Currency, Paginated } from "@/types/common";
import { at, body, bool, imageUrl, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/learning/*`. Swagger documents the request bodies but no responses, so each
 * response is read with tolerant normalisers into the Learning Hub's own types. Tighten these once
 * real payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();

/* ---------- Enums ---------- */

export const TIER_CODE: Record<CourseTier, "FREE" | "BABY" | "BOSS" | "LEADER" | "INNER_CIRCLE"> = {
  free: "FREE",
  baby: "BABY",
  boss: "BOSS",
  leader: "LEADER",
  inner_circle: "INNER_CIRCLE",
};
export function tierOf(v: string | undefined): CourseTier {
  const t = (v ?? "").toUpperCase().replace(/^DANG_/, "");
  if (t === "BABY" || t === "INSIDER") return "baby";
  if (t === "BOSS") return "boss";
  if (t === "LEADER" || t === "LEADER_ANNUAL") return "leader";
  if (t === "INNER_CIRCLE") return "inner_circle";
  return "free";
}

export const LESSON_TYPE_CODE: Record<LessonType, "VIDEO_TEXT" | "VIDEO" | "TEXT"> = { video_text: "VIDEO_TEXT", video: "VIDEO", text: "TEXT" };
const lessonTypeOf = (v: string | undefined): LessonType => {
  const t = (v ?? "").toUpperCase();
  return t === "TEXT" ? "text" : t === "VIDEO" ? "video" : "video_text";
};

export const SESSION_STATUS_CODE: Record<CourseSessionStatus, string> = { live: "LIVE", scheduled: "SCHEDULED", completed: "COMPLETED", cancelled: "CANCELLED" };
function sessionStatusOf(v: string | undefined): CourseSessionStatus {
  const s = (v ?? "").toUpperCase();
  if (s === "LIVE") return "live";
  if (s === "COMPLETED" || s === "ENDED") return "completed";
  if (s === "CANCELLED" || s === "CANCELED") return "cancelled";
  return "scheduled";
}

function learnerStatusOf(v: string | undefined, progress: number): LearnerStatus {
  const s = (v ?? "").toLowerCase();
  if (s === "completed" || s === "in_progress" || s === "not_started") return s;
  return progress >= 100 ? "completed" : progress > 0 ? "in_progress" : "not_started";
}

/* ---------- Durations ---------- */

/** "2h 30m" / "45m" / "1h" → minutes (undefined when blank or unreadable). */
export function minutesOf(label: string): number | undefined {
  const m = /^\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*$/i.exec(label);
  if (!m || (!m[1] && !m[2])) return undefined;
  return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
}
export function durationLabel(minutes: number | undefined): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`;
}

/* ---------- Courses ---------- */

function pct(v: number | undefined) {
  if (v === undefined) return 0;
  return Math.round(v <= 1 && v > 0 ? v * 100 : v);
}

function pricing(o: unknown): Course["pricing"] {
  const minor = num(o, "priceMinorUnits", "price.minorUnits", "priceKobo");
  const major = num(o, "price", "price.amount", "amount");
  const free = bool(o, "isFree") ?? (!minor && !major);
  const currency = (str(o, "currency", "price.currency") ?? "NGN").toUpperCase() as Currency;
  if (free) return { kind: "free" };
  return { kind: "paid", amount: minor !== undefined ? minor / 100 : (major ?? 0), currency: currency === "USD" ? "USD" : "NGN" };
}

function category(o: unknown): NamedRef {
  const c = str(o, "category", "category.name", "categoryName");
  return c ? { id: c, name: c } : { id: "uncategorised", name: "Uncategorised" };
}

export function toCourse(v: unknown): Course {
  const o = body(v);
  const instructor = str(o, "instructorName", "instructor.name", "instructor.displayName", "createdBy.name") ?? "DANG";
  return {
    id: str(o, "id", "courseId") ?? "",
    title: str(o, "title", "name") ?? "Untitled course",
    thumbnailUrl: imageUrl(o) ?? "/images/course-thumb.png",
    category: category(o),
    instructor: { id: instructor, name: instructor },
    accessTier: tierOf(str(o, "minTier", "accessTier", "tier")),
    pricing: pricing(o),
    enrolled: num(o, "enrolled", "enrolledCount", "enrollments", "enrollmentCount", "learners", "counts.enrolled") ?? 0,
    completionRate: pct(num(o, "completionRate", "completion", "completionPercent", "stats.completionRate")),
    updatedAt: iso(o, "updatedAt", "createdAt"),
    status: (str(o, "status") ?? "").toUpperCase() === "PUBLISHED" || bool(o, "published", "isPublished") === true ? "published" : "draft",
  };
}

const resourceOf = (r: unknown, i: number): NamedRef => ({
  id: str(r, "id", "uploadId") ?? `r${i}`,
  name: str(r, "title", "name", "fileName", "upload.fileName") ?? "File",
});

function toLesson(v: unknown): CourseLesson {
  const resources = rows(v, "resources", "files").map(resourceOf);
  const hasVideo = Boolean(str(v, "videoUploadId", "video.id", "videoUrl", "video.fileName", "videoName")) || bool(v, "hasVideo") === true;
  return {
    id: str(v, "id") ?? "",
    title: str(v, "title") ?? "Untitled lesson",
    type: lessonTypeOf(str(v, "type")),
    estimatedDuration: durationLabel(num(v, "durationMinutes", "duration")),
    content: str(v, "content", "body") ?? "",
    videoName: hasVideo ? (str(v, "video.fileName", "videoName", "video.name") ?? "Video") : null,
    resourceNames: resources.map((r) => r.name),
    resources,
  };
}

function toModule(v: unknown): CourseModule {
  return {
    id: str(v, "id") ?? "",
    title: str(v, "title") ?? "",
    description: str(v, "description") ?? "",
    lessons: rows(v, "lessons").map(toLesson),
  };
}

export function toCourseDetail(v: unknown): CourseDetail {
  const o = body(v);
  const c = isObj(o.course) ? { ...o, ...o.course } : o;
  const base = toCourse(c);
  return {
    ...base,
    courseCode: str(c, "code", "courseCode", "slug") ?? base.id.slice(0, 8).toUpperCase(),
    description: str(c, "description") ?? "",
    // Same field the list thumbnail reads, so the page never shows the placeholder when the list has a cover.
    coverUrl: imageUrl(c) ?? "/images/course-cover.jpg",
    learningObjectives: rows(c, "whatYoullLearn", "learningObjectives").filter((x): x is string => typeof x === "string"),
    requirements: rows(c, "requirements").filter((x): x is string => typeof x === "string"),
    estimatedDuration: durationLabel(num(c, "durationMinutes", "duration")),
    issuesCertificate: bool(c, "certificateEnabled", "issuesCertificate") ?? false,
    certificatesIssued: num(o, "certificatesIssued", "certificates", "stats.certificates", "certificates.issued") ?? 0,
    modules: rows(o, "modules", "structure.modules", "course.modules").map(toModule),
  };
}

export const courseSchema = z.unknown().transform((v) => toCourse(v));
export const courseDetailSchema = z.unknown().transform((v) => toCourseDetail(v));
export const courseListSchema = z.unknown().transform((v): Paginated<Course> => {
  const items = rows(v, "courses").map(toCourse);
  return { ...pageInfo(v, items.length), items };
});
export const categoriesSchema = z.unknown().transform((v) =>
  rows(v, "categories")
    .map((c) => ({ name: typeof c === "string" ? c : (str(c, "name", "category", "value") ?? ""), count: typeof c === "string" ? 0 : (num(c, "count", "courses") ?? 0) }))
    .filter((c) => c.name)
);

/** The lesson ids of a structure response (module and lesson add both return it). */
export const structureSchema = z.unknown().transform((v) => rows(body(v), "modules", "structure.modules", "course.modules").map(toModule));

/* ---------- Overview ---------- */

const metric = (o: unknown, ...paths: string[]): StatMetric => {
  for (const p of paths) {
    const x = at(o, p);
    if (x === undefined) continue;
    return {
      value: num(x) ?? num(x, "value", "count", "total") ?? 0,
      trend: { changePercent: Math.round(num(x, "changePercent", "change", "delta", "trend") ?? 0), periodLabel: str(x, "periodLabel", "period") ?? "vs last month" },
    };
  }
  return { value: 0, trend: { changePercent: 0, periodLabel: "vs last month" } };
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function toSession(v: unknown, courseTitle = ""): CourseSession {
  const o = body(v);
  return {
    id: str(o, "id") ?? "",
    courseId: str(o, "courseId", "course.id") ?? "",
    title: str(o, "title") ?? "Live session",
    description: str(o, "description") ?? "",
    courseTitle: str(o, "courseTitle", "course.title") ?? courseTitle,
    startsAt: iso(o, "startsAt", "scheduledFor", "startAt"),
    durationMins: num(o, "durationMinutes", "durationMins", "duration") ?? 60,
    status: sessionStatusOf(str(o, "status")),
    timezone: str(o, "timezone") ?? "Africa/Lagos",
  };
}

export const overviewSchema = z.unknown().transform((v): LearningOverview => {
  const o = body(v);
  const s = at(o, "stats") ?? at(o, "kpis") ?? o;
  const revenue = metric(s, "courseRevenue", "revenue");
  const minor = num(s, "courseRevenue.minorUnits", "revenueMinorUnits", "revenue.minorUnits");
  const trend = rows(o, "monthlyTrend", "trend", "enrollmentTrend", "enrolments.trend").map((p, i) => {
    const month = str(p, "month", "label");
    const label = month && /^\d{4}-\d{2}/.test(month) ? MONTHS[Number(month.slice(5, 7)) - 1] : month;
    return { month: label ?? MONTHS[i % 12]!, enrollments: num(p, "enrollments", "enrolments", "count", "value") ?? 0 };
  });
  const prog = at(o, "progress") ?? at(o, "learningProgress") ?? {};
  let completed = num(prog, "completed") ?? 0;
  let inProgress = num(prog, "inProgress", "in_progress") ?? 0;
  let notStarted = num(prog, "notStarted", "not_started") ?? 0;
  const total = completed + inProgress + notStarted;
  if (total > 0 && total !== 100) {
    completed = Math.round((completed / total) * 100);
    inProgress = Math.round((inProgress / total) * 100);
    notStarted = 100 - completed - inProgress;
  }
  return {
    stats: {
      totalCourses: metric(s, "totalCourses", "courses", "courses.total"),
      published: metric(s, "published", "publishedCourses", "courses.published"),
      activeLearners: metric(s, "activeLearners", "learners.active"),
      completionRate: metric(s, "completionRate", "completion"),
      courseRevenue: { ...revenue, value: minor !== undefined ? minor / 100 : revenue.value, currency: (str(s, "currency", "courseRevenue.currency") ?? "NGN") === "USD" ? "USD" : "NGN" },
    },
    enrollmentTrend: trend,
    progress: { completed, inProgress, notStarted },
    topCourses: rows(o, "topCourses").map((c) => {
      const course = toCourse(c);
      return {
        courseId: course.id,
        title: course.title,
        thumbnailUrl: course.thumbnailUrl,
        category: course.category.name,
        enrollments: num(c, "enrollments", "enrolments", "enrolled") ?? course.enrolled,
        completionRate: course.completionRate,
      };
    }),
    upcomingSessions: rows(o, "upcomingSessions", "upcomingLiveSessions", "liveSessions").map((x) => {
      const ses = toSession(x);
      return {
        id: ses.id,
        title: ses.title,
        courseTitle: ses.courseTitle,
        thumbnailUrl: imageUrl(x, "course.coverImageUrl", "course.imageUrl", "course.coverUrl") ?? "/images/course-thumb.png",
        startsAt: ses.startsAt,
        status: ses.status === "live" ? "live" : "upcoming",
      };
    }),
  };
});

/* ---------- Learners and sessions ---------- */

function toLearner(v: unknown): Learner {
  const user = at(v, "user") ?? at(v, "member") ?? at(v, "learner") ?? v;
  const progress = pct(num(v, "progress", "progressPercent", "completion"));
  return {
    id: str(v, "id", "enrollmentId") ?? str(user, "id") ?? "",
    name: str(user, "displayName", "name", "fullName", "profile.displayName") ?? "A member",
    username: (str(user, "handle", "username", "profile.handle") ?? "").replace(/^@/, ""),
    avatarUrl: str(user, "avatarUrl", "profile.avatarUrl"),
    tier: tierOf(str(v, "tier") ?? str(user, "tier", "plan", "membership.tier")),
    enrolledAt: iso(v, "enrolledAt", "enrolledOn", "createdAt"),
    progress,
    lastActivityAt: iso(v, "lastActivityAt", "lastActiveAt", "updatedAt"),
    status: learnerStatusOf(str(v, "status"), progress),
  };
}

export const learnerListSchema = z.unknown().transform((v): Paginated<Learner> => {
  const items = rows(v, "learners", "enrollments").map(toLearner);
  return { ...pageInfo(v, items.length), items };
});

export const sessionSchema = z.unknown().transform((v) => toSession(v));
export const sessionListSchema = z.unknown().transform((v): Paginated<CourseSession> => {
  const items = rows(v, "sessions", "liveSessions").map((x) => toSession(x));
  return { ...pageInfo(v, items.length), items };
});

/** The host's join link (start and View session both return it). */
export const joinLinkSchema = z.unknown().transform((v) => {
  const o = body(v);
  const url = str(o, "joinUrl", "url", "roomUrl", "hostUrl", "link");
  const token = str(o, "token", "meetingToken");
  if (!url) return undefined;
  if (!token || url.includes("t=")) return url;
  const u = new URL(url);
  u.searchParams.set("t", token);
  return u.toString();
});
