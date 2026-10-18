import type {
  Course,
  CourseDetail,
  CourseLesson,
  CourseModule,
  CourseSession,
  CourseSessionStatus,
  Learner,
  LearningOverview,
} from "../types";
import { CATEGORIES, INSTRUCTORS } from "./options";


const THUMB = "/images/course-cover.png";

const CATALOG = [
  { title: "Entrepreneurship Essentials", category: "finance" },
  { title: "Career Growth Playbook", category: "career" },
  { title: "Personal Finance 101", category: "finance" },
  { title: "Building a Brand That Sells", category: "business" },
  { title: "Mindful Living for Busy Women", category: "wellness" },
  { title: "Faith & Finances", category: "faith" },
  { title: "Healthy Boundaries in Relationships", category: "relationships" },
  { title: "Negotiating Your Worth", category: "career" },
] as const;

function pick<T>(list: readonly T[], index: number): T {
  const item = list[index % list.length];
  if (item === undefined) throw new Error("pick() called with an empty list");
  return item;
}

function buildCourses(count: number): Course[] {
  return Array.from({ length: count }, (_, i) => {
    const entry = pick(CATALOG, i);
    const category =
      CATEGORIES.find((c) => c.id === entry.category) ?? pick(CATEGORIES, 0);
    const paid = i % 3 === 0 || i % 4 === 0;
    return {
      id: `course-${i + 1}`,
      title: entry.title,
      thumbnailUrl: THUMB,
      category,
      instructor: pick(INSTRUCTORS, i),
      accessTier: paid ? (i % 2 === 0 ? "insider" : "inner_circle") : "free",
      pricing: paid
        ? { kind: "paid", amount: 250, currency: "USD" }
        : { kind: "free" },
      enrolled: 324 + ((i * 37) % 180),
      completionRate: 22 + ((i * 7) % 60),
      updatedAt: new Date(Date.UTC(2026, 8, 25 - (i % 20), 9, 0)).toISOString(),
      status: i % 10 < 6 ? "published" : "draft",
    };
  });
}

/** Module-level so newly created courses show up in the list during a dev session. */
export const courseStore: Course[] = buildCourses(100);

const sessionCourse = "Personal Finance 101";

export const overviewMock: LearningOverview = {
  stats: {
    totalCourses: {
      value: 22,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    published: {
      value: 3132,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    activeLearners: {
      value: 2102,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    completionRate: {
      value: 61,
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
    courseRevenue: {
      value: 4_800_000,
      currency: "NGN",
      trend: { changePercent: 8.4, periodLabel: "vs last month" },
    },
  },
  enrollmentTrend: [
    3200, 3900, 4200, 3600, 4900, 5200, 4900, 5900, 6900, 6000, 7200, 8600,
  ].map((enrollments, i) => ({
    month:
      [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ][i] ?? "",
    enrollments,
  })),
  progress: { completed: 61, inProgress: 27, notStarted: 12 },
  topCourses: Array.from({ length: 5 }, (_, i) => ({
    courseId: `course-${i + 1}`,
    title: i === 0 ? "Entrepreneurship Essentials" : "Career Growth Playbook",
    thumbnailUrl: THUMB,
    category: "Finance",
    enrollments: 324,
    completionRate: 73,
  })),
  upcomingSessions: [
    { id: "s1", status: "live", startsAt: "2025-10-11T10:00:00.000Z" },
    { id: "s2", status: "upcoming", startsAt: "2025-10-11T10:00:00.000Z" },
    { id: "s3", status: "upcoming", startsAt: "2025-10-11T10:00:00.000Z" },
    { id: "s4", status: "upcoming", startsAt: "2025-10-11T10:00:00.000Z" },
  ].map((s) => ({
    ...s,
    status: s.status as "live" | "upcoming",
    title: "Q&A: Building a budget",
    courseTitle: sessionCourse,
    thumbnailUrl: THUMB,
  })),
};

/* ───────────── Course details (mock) ───────────── */

const LOREM_ABOUT =
  "Whether you're looking to strengthen your career, grow your business, deepen your faith, or develop practical life skills, this course is designed to provide you with the knowledge and confidence to take the next step. Through structured lessons and expert guidance, you'll gain actionable insights that can be applied in your everyday life.\n\n" +
  "Throughout the course, you'll explore engaging video lessons, practical resources, and real-world examples carefully curated to enhance your learning experience. You'll also have the opportunity to participate in live sessions with instructors, ask questions, and engage in meaningful discussions with fellow members.\n\n" +
  "By the end of the programme you'll have a clear plan, a supportive community and the tools to keep growing long after the final lesson.";

const MODULE_TITLES = [
  "Mastering the Essentials",
  "Accessibility in Practice",
  "Building Systems",
  "Leveraging AI in Workflows",
];

function buildModules(courseId: string): CourseModule[] {
  return MODULE_TITLES.map((title, m) => ({
    id: `${courseId}-m${m + 1}`,
    title,
    description: "",
    lessons: Array.from({ length: 3 + m }, (_, l): CourseLesson => {
      const type =
        (["video_text", "video", "text"] as const)[(m + l) % 3] ?? "video";
      return {
        id: `${courseId}-m${m + 1}-l${l + 1}`,
        title: `Lesson ${l + 1}: ${title.split(" ")[0]} fundamentals`,
        type,
        estimatedDuration: `${10 + l * 5}m`,
        content: type === "video" ? "" : `<p>Notes for lesson ${l + 1}.</p>`,
        videoName: type === "text" ? null : `lesson-${m + 1}-${l + 1}.mp4`,
        resourceNames: l === 0 ? ["workbook.pdf"] : [],
      };
    }),
  }));
}

/** Courses created or edited during a dev session; everything else is generated on demand. */
const detailOverrides = new Map<string, CourseDetail>();

export function getMockCourseDetail(id: string): CourseDetail | null {
  const course = courseStore.find((c) => c.id === id);
  if (!course) return null;

  // The list row is the source of truth for list-level fields (status, title, price, …).
  const override = detailOverrides.get(id);
  if (override) return { ...override, ...course };

  const index = Number(id.replace(/\D/g, "")) || 1;
  return {
    ...course,
    courseCode: `TLK-COURSE-${String(index).padStart(3, "0")}`,
    description: `A comprehensive course covering workplace hazard awareness, emergency procedures, and safe equipment use for all staff.\n\n${LOREM_ABOUT}`,
    coverUrl: "/images/course-cover.png",
    learningObjectives: [
      "Define your God-given business vision",
      "Balance profit and mission",
      "Build ethical business systems",
      "Create a purpose-driven brand",
    ],
    requirements: [
      "Basic understanding of entrepreneurship",
      "Desire to build with integrity",
    ],
    estimatedDuration: "2h 30m",
    issuesCertificate: true,
    certificatesIssued: 5,
    modules: buildModules(id),
  };
}

export function saveMockCourseDetail(detail: CourseDetail): void {
  detailOverrides.set(detail.id, detail);
}

export function removeMockCourse(id: string): boolean {
  const index = courseStore.findIndex((c) => c.id === id);
  if (index === -1) return false;
  courseStore.splice(index, 1);
  detailOverrides.delete(id);
  sessionStore.delete(id);
  return true;
}

/* ───────────── Learners (mock) ───────────── */

const LEARNER_NAMES = [
  "Olayinka Ademola",
  "Ngozi Eze",
  "Funke Bakare",
  "Amina Yusuf",
  "Chidinma Okoro",
  "Ifeoma Nwankwo",
];
const TIERS = ["insider", "inner_circle", "free"] as const;

export function getMockLearners(courseId: string): Learner[] {
  const seed = Number(courseId.replace(/\D/g, "")) || 1;
  return Array.from({ length: 37 }, (_, i): Learner => {
    const progress = [75, 100, 5, 40, 0, 60][(i + seed) % 6] ?? 0;
    const name = pick(LEARNER_NAMES, i + seed);
    return {
      id: `${courseId}-learner-${i + 1}`,
      name,
      username: `@${name.split(" ")[0]?.toLowerCase().slice(0, 3)}aade${i + 1}`,
      tier: pick(TIERS, i),
      enrolledAt: new Date(
        Date.UTC(2026, 8, 25 - (i % 12), 9, 0)
      ).toISOString(),
      progress,
      lastActivityAt: new Date(
        Date.UTC(2026, 8, 26 - (i % 9), 14, 0)
      ).toISOString(),
      status:
        progress >= 100
          ? "completed"
          : progress === 0
          ? "not_started"
          : "in_progress",
    };
  });
}

/* ───────────── Sessions (mock) ───────────── */

/** Per-course, kept in memory so schedule/end/cancel/delete persist during a dev session. */
export const sessionStore = new Map<string, CourseSession[]>();

export function getMockSessions(
  courseId: string,
  courseTitle: string
): CourseSession[] {
  const existing = sessionStore.get(courseId);
  if (existing) return existing;

  const now = Date.now();
  const DAY = 86_400_000;
  const plan: readonly [CourseSessionStatus, number][] = [
    ["live", 0],
    ["live", -1],
    ["scheduled", 1],
    ["scheduled", 5],
    ["cancelled", 3],
    ["completed", -7],
    ["completed", -9],
    ["completed", -12],
    ["completed", -15],
    ["completed", -20],
    ["scheduled", 9],
    ["completed", -30],
  ];
  const sessions = plan.map(([status, offsetDays], i): CourseSession => {
    const startsAt = new Date(now + offsetDays * DAY);
    startsAt.setUTCMinutes(0, 0, 0);
    return {
      id: `${courseId}-session-${i + 1}`,
      courseId,
      title: i % 2 === 0 ? "Pitch clinic" : "Intro to investing",
      description: "Live Q&A with the instructor.",
      courseTitle,
      startsAt: startsAt.toISOString(),
      durationMins: 60,
      status,
      requiredTier: "free",
      participantLimit: null,
    };
  });
  sessionStore.set(courseId, sessions);
  return sessions;
}
