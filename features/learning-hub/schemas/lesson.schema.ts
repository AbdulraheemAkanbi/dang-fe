import { z } from "zod";
import type { LessonDraft, LessonType, ModuleDraft } from "../types";

export const LESSON_TYPES = [
  "video_text",
  "video",
  "text",
] as const satisfies readonly LessonType[];

export const LESSON_TYPE_LABELS: Readonly<Record<LessonType, string>> = {
  video_text: "Video + Text",
  video: "Video",
  text: "Text",
};

export const LESSON_TYPE_OPTIONS = LESSON_TYPES.map((value) => ({
  value,
  label: LESSON_TYPE_LABELS[value],
}));

export const hasVideo = (type: LessonType): boolean => type !== "text";
export const hasText = (type: LessonType): boolean => type !== "video";

/* ───────── file rules ───────── */
export const VIDEO_ACCEPT =
  ".mp4,.mov,.avi,video/mp4,video/quicktime,video/x-msvideo";
export const VIDEO_MAX_BYTES = 2 * 1024 ** 3;
export const RESOURCE_ACCEPT = ".pdf,.ppt,.pptx,.doc,.docx";
export const RESOURCE_MAX_BYTES = 50 * 1024 ** 2;

const extensionOf = (file: File): string =>
  file.name.split(".").pop()?.toLowerCase() ?? "";

export function validateVideoFile(file: File): string | null {
  if (!["mp4", "mov", "avi"].includes(extensionOf(file)))
    return "must be an MP4, MOV or AVI file";
  if (file.size > VIDEO_MAX_BYTES) return "is larger than 2GB";
  return null;
}

export function validateResourceFile(file: File): string | null {
  if (!["pdf", "ppt", "pptx", "doc", "docx"].includes(extensionOf(file)))
    return "must be a PDF, PPTX or Word file";
  if (file.size > RESOURCE_MAX_BYTES) return "is larger than 50MB";
  return null;
}

export const isRichTextEmpty = (html: string): boolean =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim() === "";

/* ───────── lesson form ───────── */
const fileSchema = z.custom<File>(
  (v) => typeof File !== "undefined" && v instanceof File
);

export const lessonFormSchema = z
  .object({
    type: z.enum(LESSON_TYPES),
    title: z
      .string()
      .trim()
      .min(1, "Lesson title is required")
      .max(120, "Title must be 120 characters or fewer"),
    content: z.string(),
    video: fileSchema.nullable(),
    resources: z.array(fileSchema).max(10, "Attach 10 files or fewer"),
    estimatedDuration: z
      .string()
      .trim()
      .max(20, "Keep this short, e.g. 8 mins"),
  })
  .superRefine((v, ctx) => {
    if (hasVideo(v.type)) {
      const problem = v.video
        ? validateVideoFile(v.video)
        : "Upload a video for this lesson";
      if (problem)
        ctx.addIssue({ code: "custom", path: ["video"], message: problem });
    }
    if (hasText(v.type) && isRichTextEmpty(v.content)) {
      ctx.addIssue({
        code: "custom",
        path: ["content"],
        message: "Add the written content for this lesson",
      });
    }
  });

export type LessonFormValues = z.infer<typeof lessonFormSchema>;

export const defaultLessonTitle = (type: LessonType): string =>
  `New ${LESSON_TYPE_LABELS[type]} Lesson`;

export function createLessonDefaults(
  type: LessonType = "video_text"
): LessonFormValues {
  return {
    type,
    title: defaultLessonTitle(type),
    content: "",
    video: null,
    resources: [],
    estimatedDuration: "",
  };
}

export function toLessonFormValues(lesson: LessonDraft): LessonFormValues {
  const { type, title, content, video, resources, estimatedDuration } = lesson;
  return { type, title, content, video, resources, estimatedDuration };
}

/** Drops fields that don't apply to the chosen type so stale data isn't saved. */
export function toLessonDraft(
  values: LessonFormValues,
  id: string,
  /** The lesson being edited, so files already saved on the server are kept. */
  previous?: LessonDraft
): LessonDraft {
  return {
    id,
    type: values.type,
    title: values.title,
    content: hasText(values.type) ? values.content : "",
    video: hasVideo(values.type) ? values.video : null,
    resources: values.resources,
    estimatedDuration: values.estimatedDuration,
    existingVideoName: hasVideo(values.type) ? previous?.existingVideoName : undefined,
    existingResources: previous?.existingResources,
  };
}

/* ───────── builder-level validation ───────── */
export interface BuilderIssue {
  moduleId: string;
  message: string;
}

export function getBuilderIssues(
  modules: readonly ModuleDraft[]
): BuilderIssue[] {
  if (modules.length === 0)
    return [{ moduleId: "", message: "Add at least one module" }];
  return modules.flatMap((m, i): BuilderIssue[] => [
    ...(m.title.trim()
      ? []
      : [{ moduleId: m.id, message: `Module ${i + 1} needs a title` }]),
    ...(m.lessons.length > 0
      ? []
      : [
          {
            moduleId: m.id,
            message: `Module ${i + 1} needs at least one lesson`,
          },
        ]),
  ]);
}
