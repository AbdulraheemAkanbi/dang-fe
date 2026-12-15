import { createId } from "@/lib/id";
import type { CourseDetailsFormValues } from "./course-details.schema";
import type { CourseDetail, CourseModule, ModuleDraft } from "../types";

export function toCourseDetailsFormValues(
  course: CourseDetail
): CourseDetailsFormValues {
  const paid = course.pricing.kind === "paid";
  return {
    coverImage: null, // current cover shown from coverUrl; a new upload replaces it
    title: course.title,
    description: course.description,
    category: course.category.id === "uncategorised" ? "" : course.category.id,
    estimatedDuration: course.estimatedDuration,
    currency: course.pricing.kind === "paid" ? course.pricing.currency : "NGN",
    isFree: !paid,
    price: course.pricing.kind === "paid" ? String(course.pricing.amount) : "",
    learningObjectives: course.learningObjectives.join("\n"),
    requirements: course.requirements.join("\n"),
    certificate: course.issuesCertificate,
    accessTier: course.accessTier,
    instructorName: course.instructor.name === "DANG" ? "" : course.instructor.name,
  };
}

export function toModuleDrafts(
  modules: readonly CourseModule[]
): ModuleDraft[] {
  return modules.map((m) => ({
    id: m.id || createId(),
    title: m.title,
    description: m.description,
    lessons: m.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      type: l.type,
      content: l.content,
      video: null,
      existingVideoName: l.videoName ?? undefined,
      resources: [],
      existingResources: l.resourceNames,
      estimatedDuration: l.estimatedDuration,
    })),
  }));
}
