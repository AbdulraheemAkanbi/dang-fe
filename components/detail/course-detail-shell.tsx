"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { useToastStore } from "@/stores/toast-store";
import { useCourseDraftStore } from "../../features/learning-hub/hooks/use-course-draft-store";
import {
  useCourse,
  useDeleteCourse,
  useSetCourseStatus,
} from "../../features/learning-hub/hooks/use-learning-hub";
import { CourseHeader } from "./course-header";
import { CourseStats } from "./course-stats";
import { SessionDrawer } from "./session-drawer";

type CourseAction = "publish" | "unpublish" | "delete";

const DIALOGS: Record<
  CourseAction,
  {
    title: string;
    description: string;
    confirmLabel: string;
    tone: "danger" | "primary";
  }
> = {
  publish: {
    title: "Publish this course?",
    description:
      "Learners with the right access tier will be able to find and enroll in this course right away.",
    confirmLabel: "Yes, Publish",
    tone: "primary",
  },
  unpublish: {
    title: "Unpublish this course?",
    description:
      "The course will be hidden from learners and moved back to drafts. Learners who are already enrolled keep their progress.",
    confirmLabel: "Yes, Unpublish",
    tone: "danger",
  },
  delete: {
    title: "Delete this course?",
    description:
      "Are you sure you want to permanently delete this course? All modules, lessons and learner progress will be removed. This action cannot be undone.",
    confirmLabel: "Yes, Delete",
    tone: "danger",
  },
};

export function CourseDetailShell({ children }: { children: ReactNode }) {
  const { courseId } = useParams<{ courseId: string }>();
  const router = useRouter();
  const pushToast = useToastStore((s) => s.push);
  const startEditing = useCourseDraftStore((s) => s.startEditing);
  const { data: course, isLoading, isError } = useCourse(courseId);
  const setStatus = useSetCourseStatus(courseId);
  const deleteCourse = useDeleteCourse(courseId);
  const [action, setAction] = useState<CourseAction | null>(null);
  const [sessionOpen, setSessionOpen] = useState(false);

  const base = `/learning-hub/courses/${courseId}`;
  const tabs: readonly TabNavItem[] = [
    { label: "Overview", href: base, exact: true },
    { label: "Content", href: `${base}/content` },
    { label: "Learners", href: `${base}/learners` },
    { label: "Live Sessions", href: `${base}/sessions` },
  ];

  const back = (
    <Link
      href="/learning-hub/courses"
      className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"
    >
      <ChevronLeft className="size-4" aria-hidden /> Course Details
    </Link>
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-[190px] w-full rounded-2xl" />
        <Skeleton className="h-52 w-full rounded-2xl" />
      </div>
    );
  }
  if (isError || !course) {
    return (
      <div className="space-y-4">
        {back}
        <div className="rounded-2xl bg-white p-12 text-center">
          <h1 className="font-heading text-lg font-medium">Course not found</h1>
          <p className="mt-1 text-sm text-ink-muted">
            It may have been deleted, or the link is incorrect.
          </p>
        </div>
      </div>
    );
  }

  const edit = () => {
    startEditing(course);
    router.push("/learning-hub/courses/new");
  };
  const lessonCount = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  const requestPublish = () => {
    if (lessonCount === 0) {
      pushToast({
        tone: "error",
        title: "Can’t publish yet",
        description: "Add at least one lesson before publishing this course.",
      });
      return;
    }
    setAction("publish");
  };

  const confirm = async () => {
    if (!action) return;
    try {
      if (action === "delete") {
        await deleteCourse.mutateAsync();
        pushToast({
          tone: "success",
          title: "Course deleted",
          description: `“${course.title}” was permanently deleted.`,
        });
        router.replace("/learning-hub/courses");
        return;
      }
      await setStatus.mutateAsync(action === "publish" ? "published" : "draft");
      pushToast({
        tone: "success",
        title: action === "publish" ? "Course published" : "Course unpublished",
        description:
          action === "publish"
            ? `“${course.title}” is now visible to learners.`
            : `“${course.title}” was moved back to drafts.`,
      });
      setAction(null);
    } catch {
      pushToast({
        tone: "error",
        title: "Something went wrong",
        description: "Please try again.",
      });
    }
  };

  return (
    <div className="space-y-4">
      {back}
      <CourseHeader
        course={course}
        onCreateLiveRoom={() => setSessionOpen(true)}
        onEdit={edit}
        onPublish={requestPublish}
        onUnpublish={() => setAction("unpublish")}
        onDelete={() => setAction("delete")}
      />
      <CourseStats course={course} />
      <TabNav items={tabs} ariaLabel="Course sections" className="pt-4" />
      <div>{children}</div>
      <SessionDrawer
        open={sessionOpen}
        onClose={() => setSessionOpen(false)}
        courseId={course.id}
        courseTitle={course.title}
      />
      <ConfirmDialog
        open={action !== null}
        {...DIALOGS[action ?? "delete"]}
        loading={setStatus.isPending || deleteCourse.isPending}
        onConfirm={() => void confirm()}
        onCancel={() => setAction(null)}
      />
    </div>
  );
}
