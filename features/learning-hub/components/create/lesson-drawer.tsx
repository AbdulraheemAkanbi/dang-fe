"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { FileUpload } from "@/components/ui/file-upload";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { createId } from "@/lib/id";
import {
  LESSON_TYPE_OPTIONS,
  RESOURCE_ACCEPT,
  VIDEO_ACCEPT,
  createLessonDefaults,
  defaultLessonTitle,
  hasText,
  hasVideo,
  lessonFormSchema,
  toLessonDraft,
  toLessonFormValues,
  validateResourceFile,
  validateVideoFile,
  type LessonFormValues,
} from "../../schemas/lesson.schema";
import type { LessonDraft } from "../../types";

interface LessonDrawerProps {
  open: boolean;
  /** The lesson being edited, or `null` when creating. */
  lesson: LessonDraft | null;
  onClose: () => void;
  onSave: (lesson: LessonDraft) => void;
}

function LessonForm({
  lesson,
  onClose,
  onSave,
}: Omit<LessonDrawerProps, "open">) {
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<LessonFormValues>({
    resolver: zodResolver(lessonFormSchema),
    defaultValues: lesson ? toLessonFormValues(lesson) : createLessonDefaults(),
  });
  const type = useWatch({ control, name: "type" });

  const submit = (values: LessonFormValues) =>
    onSave(toLessonDraft(values, lesson?.id ?? createId(), lesson ?? undefined));

  return (
    <form
      onSubmit={handleSubmit(submit)}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <SegmentedControl
              ariaLabel="Lesson type"
              options={LESSON_TYPE_OPTIONS}
              value={field.value}
              onChange={(next) => {
                // Keep the auto-generated title in sync until the admin writes their own.
                if (getValues("title") === defaultLessonTitle(field.value))
                  setValue("title", defaultLessonTitle(next));
                field.onChange(next);
              }}
            />
          )}
        />

        <FormField label="Lesson Title" required error={errors.title?.message}>
          {({ invalid, ...aria }) => (
            <Input invalid={invalid} {...aria} {...register("title")} />
          )}
        </FormField>

        {hasText(type) && (
          <FormField label="Written Content" error={errors.content?.message}>
            {({ id, invalid }) => (
              <Controller
                control={control}
                name="content"
                render={({ field }) => (
                  <RichTextEditor
                    key={id}
                    label="Written content"
                    value={field.value}
                    onChange={field.onChange}
                    invalid={invalid}
                    placeholder={
                      type === "video_text"
                        ? "Add rich text content to accompany the video…"
                        : "Write the lesson content…"
                    }
                  />
                )}
              />
            )}
          </FormField>
        )}

        {hasVideo(type) && (
          <FormField label="Video" error={undefined}>
            {() => (
              <Controller
                control={control}
                name="video"
                render={({ field }) => (
                  <FileUpload
                    files={field.value ? [field.value] : []}
                    onChange={(files) => field.onChange(files[0] ?? null)}
                    accept={VIDEO_ACCEPT}
                    validate={validateVideoFile}
                    title="Upload Video"
                    hint="MP4, MOV, AVI · Max 2GB"
                    error={errors.video?.message}
                  />
                )}
              />
            )}
          </FormField>
        )}

        <FormField label="Resources" error={undefined}>
          {() => (
            <Controller
              control={control}
              name="resources"
              render={({ field }) => (
                <FileUpload
                  multiple
                  variant="subtle"
                  files={field.value}
                  onChange={field.onChange}
                  accept={RESOURCE_ACCEPT}
                  validate={validateResourceFile}
                  title="Attach downloadable files"
                  hint="Upload PDFs, PPTX or word documents to provide more course context for learners"
                  error={errors.resources?.message}
                />
              )}
            />
          )}
        </FormField>

        <FormField
          label="Estimated Duration"
          error={errors.estimatedDuration?.message}
        >
          {({ invalid, ...aria }) => (
            <Input
              placeholder="e.g. 8 mins"
              invalid={invalid}
              {...aria}
              {...register("estimatedDuration")}
            />
          )}
        </FormField>
      </div>

      <div className="flex items-center justify-between border-t border-line px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Save Lesson</Button>
      </div>
    </form>
  );
}

export function LessonDrawer({
  open,
  lesson,
  onClose,
  onSave,
}: LessonDrawerProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      label={lesson ? "Edit lesson" : "Create lesson"}
    >
      <DialogHeader
        title={lesson ? "Edit Lesson" : "Create Lesson"}
        onClose={onClose}
      />
      <LessonForm lesson={lesson} onClose={onClose} onSave={onSave} />
    </Dialog>
  );
}
