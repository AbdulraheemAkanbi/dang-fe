"use client";

import { Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatMetaDate, formatPrice } from "@/lib/format";
import type { CourseDetail } from "@/features/learning-hub/types";
import { CourseActionsMenu } from "./course-action-menu";

interface Props {
  course: CourseDetail;
  onCreateLiveRoom: () => void;
  onEdit: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onDelete: () => void;
}

export function CourseHeader({
  course,
  onCreateLiveRoom,
  onEdit,
  onPublish,
  onUnpublish,
  onDelete,
}: Props) {
  const published = course.status === "published";
  const summary = course.description.split(/\n\s*\n/)[0] ?? "";
  const meta = [
    { label: "Last Updated", value: formatMetaDate(course.updatedAt) },
    { label: "Course ID", value: course.courseCode },
    { label: "Category", value: course.category.name },
    {
      label: "Price",
      value:
        course.pricing.kind === "free"
          ? "Free"
          : formatPrice(course.pricing.amount, course.pricing.currency),
    },
    {
      label: "Course status",
      value: published ? "Published" : "Draft",
      valueClass: published ? "text-success" : "text-warning",
    },
  ];
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={course.coverUrl}
        alt=""
        className="h-[190px] w-full rounded-t-2xl object-cover"
      />
      <Card className="-mt-px rounded-2xl rounded-t-none p-8 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <h1 className="font-heading text-2xl font-medium">
              {course.title}
            </h1>
            <p className="mt-2 line-clamp-2 text-base text-ink-muted">
              {summary}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="h-11 px-4"
              leftIcon={<Video className="size-4" aria-hidden />}
              onClick={onCreateLiveRoom}
            >
              Create Live Room
            </Button>
            <Button
              variant="outline-brand"
              className="h-11 px-4"
              onClick={onEdit}
            >
              Edit Course
            </Button>
            <CourseActionsMenu
              published={published}
              onEdit={onEdit}
              onPublish={onPublish}
              onUnpublish={onUnpublish}
              onDelete={onDelete}
            />
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 border-t border-line-soft sm:grid-cols-3 lg:grid-cols-5">
          {meta.map((m) => (
            <div
              key={m.label}
              className="border-r border-line-soft px-4 py-5 text-center last:border-r-0"
            >
              <dd
                className={`text-[15px] font-medium text-ink ${
                  m.valueClass ?? ""
                }`}
              >
                {m.value}
              </dd>
              <dt className="mt-1 text-[13px] text-ink-subtle">{m.label}</dt>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
