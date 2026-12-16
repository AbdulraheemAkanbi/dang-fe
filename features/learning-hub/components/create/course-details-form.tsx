"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/stores/toast-store";
import { CURRENCY_OPTIONS, TIER_OPTIONS } from "../../data/options";
import { useCourseDraftStore } from "../../hooks/use-course-draft-store";
import { useCategoryOptions, useSaveCourse } from "../../hooks/use-learning-hub";
import { errorMessage } from "@/services/core/api-error";
import {
  COURSE_DETAILS_DEFAULTS,
  COVER_ACCEPTED_TYPES,
  courseDetailsSchema,
  toCreateCoursePayload,
  type CourseDetailsFormValues,
} from "../../schemas/course-details.schema";

export function CourseDetailsForm() {
  const router = useRouter();
  const pushToast = useToastStore((s) => s.push);
  const {
    details,
    draftCourseId,
    setDetails,
    adoptSaved,
    reset: resetDraft,
  } = useCourseDraftStore();
  const saveCourse = useSaveCourse();
  const categories = useCategoryOptions();
  const modules = useCourseDraftStore((s) => s.modules);

  const {
    register,
    control,
    handleSubmit,
    getValues,
    trigger,
    setValue,
    formState: { errors },
  } = useForm<CourseDetailsFormValues>({
    resolver: zodResolver(courseDetailsSchema),
    defaultValues: details ?? COURSE_DETAILS_DEFAULTS,
  });

  const isFree = useWatch({ control, name: "isFree" });

  const onContinue = (values: CourseDetailsFormValues) => {
    setDetails(values);
    router.push("/learning-hub/courses/new/builder");
  };

  const onSaveDraft = async () => {
    // Drafts only need the essentials, so validate just the title.
    if (!(await trigger("title"))) return;
    const values = getValues();
    setDetails(values);
    try {
      const course = await saveCourse.mutateAsync({
        payload: toCreateCoursePayload(values, "draft", modules),
        id: draftCourseId,
      });
      adoptSaved(course);
      pushToast({
        tone: "success",
        title: "Draft saved",
        description: `“${values.title}” was saved as a draft.`,
      });
    } catch (e) {
      pushToast({
        tone: "error",
        title: "Couldn’t save draft",
        description: errorMessage(e),
      });
    }
  };

  const onCancel = () => {
    resetDraft();
    router.push("/learning-hub/courses");
  };

  return (
    <form onSubmit={handleSubmit(onContinue)} noValidate>
      <h2 className="text-lg font-medium">Course Details</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Set up the basic information learners will see when they discover or
        open this course.
      </p>

      <Card className="mt-5 space-y-6 p-5">
        <div>
          <p className="mb-2 text-[13px] font-medium">Course Cover Image</p>
          <Controller
            control={control}
            name="coverImage"
            render={({ field }) => (
              <FileDropzone
                value={field.value}
                onChange={field.onChange}
                accept={COVER_ACCEPTED_TYPES}
                title="Upload cover image"
                hint="PNG, JPG · Recommended 1280×720"
                error={errors.coverImage?.message}
              />
            )}
          />
        </div>

        <FormField label="Course Title" required error={errors.title?.message}>
          {({ invalid, ...aria }) => (
            <Input
              placeholder="Enter course title"
              invalid={invalid}
              {...aria}
              {...register("title")}
            />
          )}
        </FormField>

        <FormField
          label="Course Description"
          error={errors.description?.message}
        >
          {({ invalid, ...aria }) => (
            <Textarea
              rows={4}
              placeholder="Detailed description of the course"
              invalid={invalid}
              {...aria}
              {...register("description")}
            />
          )}
        </FormField>

        <div className="grid gap-6 md:grid-cols-2">
          <FormField label="Category" error={errors.category?.message}>
            {({ invalid, ...aria }) => (
              <Select
                placeholder="Select category"
                options={categories}
                invalid={invalid}
                {...aria}
                {...register("category")}
              />
            )}
          </FormField>
          <FormField
            label="Estimated Duration"
            error={errors.estimatedDuration?.message}
          >
            {({ invalid, ...aria }) => (
              <Input
                placeholder="e.g. 2h 30m"
                invalid={invalid}
                {...aria}
                {...register("estimatedDuration")}
              />
            )}
          </FormField>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <FormField label="Who can take it">
            {({ invalid, ...aria }) => (
              <Select options={TIER_OPTIONS} invalid={invalid} {...aria} {...register("accessTier")} />
            )}
          </FormField>
          <FormField label="Instructor" error={errors.instructorName?.message}>
            {({ invalid, ...aria }) => (
              <Input placeholder="e.g. Amara Okafor" invalid={invalid} {...aria} {...register("instructorName")} />
            )}
          </FormField>
        </div>

        <div className="space-y-3">
          <FormField label="Course Price" error={errors.price?.message}>
            {({ invalid, ...aria }) => (
              <div className="flex gap-3">
                <div className="w-36 shrink-0">
                  <Select
                    aria-label="Currency"
                    options={CURRENCY_OPTIONS}
                    disabled={isFree}
                    {...register("currency")}
                  />
                </div>
                <Input
                  inputMode="decimal"
                  placeholder="e.g. 25,000"
                  disabled={isFree}
                  invalid={invalid}
                  {...aria}
                  {...register("price")}
                />
              </div>
            )}
          </FormField>
          <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px]">
            Make this course free ?
            <Switch
              {...register("isFree", {
                onChange: (e: { target: { checked: boolean } }) => {
                  if (e.target.checked)
                    setValue("price", "", { shouldValidate: true });
                },
              })}
            />
          </label>
        </div>

        <FormField
          label="What You’ll Learn"
          error={errors.learningObjectives?.message}
        >
          {({ invalid, ...aria }) => (
            <Textarea
              rows={3}
              placeholder="List the key learning objectives (one per line)"
              invalid={invalid}
              {...aria}
              {...register("learningObjectives")}
            />
          )}
        </FormField>

        <FormField label="Requirements" error={errors.requirements?.message}>
          {({ invalid, ...aria }) => (
            <Textarea
              rows={3}
              placeholder="List the key learning Requirements (one per line)"
              invalid={invalid}
              {...aria}
              {...register("requirements")}
            />
          )}
        </FormField>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line p-4">
          <span>
            <span className="block text-sm font-medium">Certificate</span>
            <span className="mt-0.5 block text-xs text-ink-muted">
              Issue a certificate on course completion
            </span>
          </span>
          <Switch {...register("certificate")} />
        </label>
      </Card>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => void onSaveDraft()}
            loading={saveCourse.isPending}
          >
            Save Draft
          </Button>
          <Button type="submit">Continue to course builder</Button>
        </div>
      </div>
    </form>
  );
}
