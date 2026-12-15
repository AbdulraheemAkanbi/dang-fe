import type { Currency, Trend } from '@/types/common';

/** The API's access tiers (FREE | BABY | BOSS | LEADER | INNER_CIRCLE). */
export type CourseTier = 'free' | 'baby' | 'boss' | 'leader' | 'inner_circle';

export type CourseStatus = 'published' | 'draft';
export type SessionStatus = 'live' | 'upcoming';

export type CoursePricing =
  | { kind: 'free' }
  | { kind: 'paid'; amount: number; currency: Currency };

export interface NamedRef {
  id: string;
  name: string;
}

export interface Course {
  id: string;
  title: string;
  thumbnailUrl: string;
  category: NamedRef;
  instructor: NamedRef;
  accessTier: CourseTier;
  pricing: CoursePricing;
  enrolled: number;
  /** 0–100 */
  completionRate: number;
  /** ISO 8601 */
  updatedAt: string;
  status: CourseStatus;
}

/* ───────────── Overview ───────────── */

export interface StatMetric {
  value: number;
  trend: Trend;
}

export interface LearningStats {
  totalCourses: StatMetric;
  published: StatMetric;
  activeLearners: StatMetric;
  completionRate: StatMetric;
  courseRevenue: StatMetric & { currency: Currency };
}

export interface EnrollmentPoint {
  /** "Jan" … "Dec" */
  month: string;
  enrollments: number;
}

/** Percentages that sum to 100. */
export interface LearningProgress {
  completed: number;
  inProgress: number;
  notStarted: number;
}

export interface CoursePerformance {
  courseId: string;
  title: string;
  thumbnailUrl: string;
  category: string;
  enrollments: number;
  completionRate: number;
}

export interface LiveSession {
  id: string;
  title: string;
  courseTitle: string;
  thumbnailUrl: string;
  /** ISO 8601 */
  startsAt: string;
  status: SessionStatus;
}

export interface LearningOverview {
  stats: LearningStats;
  enrollmentTrend: EnrollmentPoint[];
  progress: LearningProgress;
  topCourses: CoursePerformance[];
  upcomingSessions: LiveSession[];
}

/* ───────────── Create course ───────────── */
export type LessonType = "video_text" | "video" | "text";

export interface LessonDraft {
  id: string;
  title: string;
  type: LessonType;
  /** Rich-text HTML. Empty for `video` lessons. */
  content: string;
  /** `null` for `text` lessons. */
  video: File | null;
  resources: File[];
  estimatedDuration: string;
  /** Video already saved on the server (editing a course); replaced if a new file is picked. */
  existingVideoName?: string;
  /** Resource files already saved on the server (editing a course), by title. */
  existingResources?: string[];
}

export interface ModuleDraft {
  id: string;
  title: string;
  description: string;
  lessons: LessonDraft[];
}


export interface CreateCoursePayload {
  title: string;
  description: string;
  /** `null` until the admin picks one (allowed for drafts). */
  categoryId: string | null;
  /** Free-form, e.g. "2h 30m" */
  estimatedDuration: string;
  pricing: CoursePricing;
  learningObjectives: string[];
  requirements: string[];
  issuesCertificate: boolean;
  coverImage: File | null;
  status: CourseStatus;
  modules: ModuleDraft[];
  accessTier: CourseTier;
  instructorName: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  type: LessonType;
  estimatedDuration: string;
  content: string;
  videoName: string | null;
  resourceNames: string[];
  /** Saved files with their ids (kept when a lesson is edited). */
  resources: NamedRef[];
}
export interface CourseModule {
  id: string;
  title: string;
  description: string;
  lessons: CourseLesson[];
}

export interface CourseDetail extends Course {
  courseCode: string; // "TLK-COURSE-001"
  description: string; // paragraphs separated by a blank line
  coverUrl: string;
  learningObjectives: string[];
  requirements: string[];
  estimatedDuration: string;
  issuesCertificate: boolean;
  certificatesIssued: number;
  modules: CourseModule[];
}

export type LearnerStatus = "completed" | "in_progress" | "not_started";
export interface Learner {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  tier: CourseTier;
  enrolledAt: string;
  progress: number;
  lastActivityAt: string;
  status: LearnerStatus;
}

export type CourseSessionStatus =
  | "live"
  | "scheduled"
  | "completed"
  | "cancelled";
export interface CourseSession {
  id: string;
  courseId: string;
  title: string;
  description: string;
  courseTitle: string;
  startsAt: string;
  durationMins: number;
  status: CourseSessionStatus;
  timezone: string;
}
export interface CreateSessionPayload {
  courseId: string;
  title: string;
  description: string;
  startsAt: string;
  timeZone: string;
  durationMins: number;
}



export interface NamedRef {
  id: string;
  name: string;
}

/** Spec §3.1 `spaces`. "Archived" in the UI maps to `is_active = false`. */
export interface Space {
  id: string;
  /** Human-readable id shown in Details, e.g. "SP-0148". */
  code: string;
  name: string;
  slug: string;
  description: string;
  category: NamedRef;
  minimumTier: CourseTier;
  isActive: boolean;
  coverUrl: string;
  coverFileName: string;
  guidelines: string[];
  memberCount: number;
  moderatorCount: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
  createdBy: string;
}

export type ActiveFilter = "all" | "active" | "inactive";

export interface StatusCounts {
  all: number;
  active: number;
  inactive: number;
}

interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Chip counts for the current search (not the status chip itself). */
  counts: StatusCounts;
}

export type SpaceList = PagedResult<Space>;
export type MemberList = PagedResult<SpaceMember>;

export interface OverviewStat {
  id: "total" | "active" | "members" | "posts";
  label: string;
  value: number;
  trend: Trend;
}

export interface ActivityPoint {
  label: string;
  posts: number;
  replies: number;
}

export interface MostActiveSpace {
  id: string;
  name: string;
  coverUrl: string;
  memberCount: number;
  newPosts: number;
  lastActivityAt: string;
}

export interface RecentActivity {
  id: string;
  actorName: string;
  /** e.g. "created a new post in" */
  action: string;
  space: NamedRef;
  excerpt: string;
  at: string;
}

export interface CommunityOverview {
  stats: OverviewStat[];
  activity: ActivityPoint[];
  mostActive: MostActiveSpace[];
  recent: RecentActivity[];
}

export type MemberRole = "member" | "moderator";

export interface SpaceMember {
  id: string;
  name: string;
  /** Shown as "@aisha". */
  username: string;
  avatarUrl?: string;
  role: MemberRole;
  isActive: boolean;
  joinedAt: string;
  /** When they became a moderator (Moderators tab "Date Assigned"). */
  assignedAt?: string;
  lastActiveAt: string;
}

/** Someone who can be added to a space. */
export interface MemberCandidate {
  id: string;
  name: string;
  username: string;
}

export interface SpacePost {
  id: string;
  spaceId: string;
  author: { id: string; name: string; role: MemberRole; avatarUrl?: string };
  body: string;
  tag: string;
  createdAt: string;
  isPinned: boolean;
  likeCount: number;
  replyCount: number;
}

export interface SpaceSidebar {
  pendingPosts: number;
  repliesToday: number;
  repliesChange: number;
  repliesSeries: number[];
  postsToday: number;
  postsChange: number;
  postsSeries: number[];
}

export interface SpaceInput {
  name: string;
  description: string;
  categoryId: string;
}

export interface SpaceUpdate extends Partial<SpaceInput> {
  guidelines?: string[];
  isActive?: boolean;
}
