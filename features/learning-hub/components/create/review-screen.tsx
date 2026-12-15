"use client";

import { ClipboardList, Layers } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useCourseDraftStore } from "../../hooks/use-course-draft-store";
import { useSaveCourse } from "../../hooks/use-learning-hub";
import { toCreateCoursePayload } from "../../schemas/course-details.schema";
import { getBuilderIssues } from "../../schemas/lesson.schema";
import { PublishSuccessDialog } from "./publish-success-dialog";
import { ReviewSummaryCard } from "./review-summary-card";

export function ReviewScreen() {
  const router = useRouter();
  const pushToast = useToastStore((s) => s.push);
  const { details, modules, draftCourseId, adoptSaved, reset } =
    useCourseDraftStore();
  const saveCourse = useSaveCourse();
  const [published, setPublished] = useState(false);

  useEffect(() => {
    if (!details && !published) router.replace("/learning-hub/courses/new");
  }, [details, published, router]);

  if (!details) return null;

  const lessonCount = modules.reduce((total, m) => total + m.lessons.length, 0);
  const category = details.category;
  const price = details.isFree
    ? "Free"
    : formatMoney(Number(details.price.replace(/,/g, "")), details.currency);

  const submit = async (status: "draft" | "published") => {
    if (status === "published") {
      const issue = getBuilderIssues(modules)[0];
      if (issue) {
        pushToast({
          tone: "error",
          title: "Course content is incomplete",
          description: issue.message,
        });
        router.push("/learning-hub/courses/new/builder");
        return;
      }
    }
    try {
      const course = await saveCourse.mutateAsync({
        payload: toCreateCoursePayload(details, status, modules),
        id: draftCourseId,
      });
      adoptSaved(course);
      if (status === "published") setPublished(true);
      else
        pushToast({
          tone: "success",
          title: "Draft saved",
          description: `“${details.title}” was saved as a draft.`,
        });
    } catch (e) {
      pushToast({
        tone: "error",
        title: status === "published" ? "Couldn’t publish the course" : "Couldn’t save the course",
        description: errorMessage(e),
      });
    }
  };

  const viewCourse = () => {
    reset();
    router.push("/learning-hub/courses");
  };

  return (
    <div>
      <h2 className="font-heading text-lg font-medium">Review &amp; Publish</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Review your course before publishing it to learners.
      </p>

      <div className="mt-5 space-y-5">
        <ReviewSummaryCard
          icon={ClipboardList}
          title="Course Details"
          rows={[
            { label: "Title", value: details.title },
            { label: "Description", value: details.description },
            { label: "Duration", value: details.estimatedDuration },
            { label: "Category", value: category },
            { label: "Course Price", value: price },
            {
              label: "Issue Certificate",
              value: details.certificate ? "Yes" : "No",
            },
          ]}
        />
        <ReviewSummaryCard
          icon={Layers}
          title="Course Structure"
          rows={[
            { label: "Modules", value: String(modules.length) },
            { label: "Lessons", value: String(lessonCount) },
          ]}
        />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <LinkButton href="/learning-hub/courses/new/builder" variant="outline">
          Back
        </LinkButton>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => void submit("draft")}
            disabled={saveCourse.isPending}
          >
            Save Draft
          </Button>
          <Button
            onClick={() => void submit("published")}
            loading={saveCourse.isPending}
          >
            Publish Course
          </Button>
        </div>
      </div>

      <PublishSuccessDialog open={published} onViewCourse={viewCourse} />
    </div>
  );
}
