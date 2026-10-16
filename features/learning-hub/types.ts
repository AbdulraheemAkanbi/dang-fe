/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Currency, MembershipTier, Trend } from '@/types/common';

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
  accessTier: MembershipTier;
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
  existingVideoName: string | undefined;
  existingResources: any;
  id: string;
  title: string;
  type: LessonType;
  /** Rich-text HTML. Empty for `video` lessons. */
  content: string;
  /** `null` for `text` lessons. */
  video: File | null;
  resources: File[];
  estimatedDuration: string;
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
}

export interface CourseLesson {
  id: string;
  title: string;
  type: LessonType;
  estimatedDuration: string;
  content: string;
  videoName: string | null;
  resourceNames: string[];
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
  tier: MembershipTier;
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
  requiredTier: MembershipTier;
  participantLimit: number | null;
}
export interface CreateSessionPayload {
  courseId: string;
  title: string;
  description: string;
  startsAt: string;
  timeZone: string;
  durationMins: number;
  requiredTier: MembershipTier;
  participantLimit: number | null;
}