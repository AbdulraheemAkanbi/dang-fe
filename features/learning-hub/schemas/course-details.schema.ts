import { z } from 'zod';
import type { CreateCoursePayload, CourseStatus, ModuleDraft } from '../types';

export const COVER_ACCEPTED_TYPES = ['image/png', 'image/jpeg'] as const;
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

const coverImageSchema = z
  .custom<File>((v) => typeof File !== 'undefined' && v instanceof File)
  .nullable()
  .superRefine((file, ctx) => {
    if (!file) return;
    if (!(COVER_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
      ctx.addIssue({ code: 'custom', message: 'Cover image must be a PNG or JPG' });
    } else if (file.size > COVER_MAX_BYTES) {
      ctx.addIssue({ code: 'custom', message: 'Cover image must be 5MB or smaller' });
    }
  });

export const courseDetailsSchema = z
  .object({
    coverImage: coverImageSchema,
    title: z
      .string()
      .trim()
      .min(1, 'Course title is required')
      .min(3, 'Title must be at least 3 characters')
      .max(120, 'Title must be 120 characters or fewer'),
    description: z.string().trim().max(5000, 'Description must be 5,000 characters or fewer'),
    /** Optional for drafts; enforce at Review & Publish. */
    category: z.string(),
    estimatedDuration: z
      .string()
      .trim()
      .regex(/^(?:\d+h(?:\s*\d+m)?|\d+m)?$/i, 'Use a format like 2h 30m'),
    currency: z.enum(['NGN', 'USD']),
    isFree: z.boolean(),
    price: z.string().trim(),
    learningObjectives: z.string(),
    requirements: z.string(),
    certificate: z.boolean(),
    accessTier: z.enum(['free', 'baby', 'boss', 'leader', 'inner_circle']),
    instructorName: z.string().trim().max(100, 'Keep the name under 100 characters'),
  })
  .superRefine((values, ctx) => {
    if (values.isFree) return;
    const amount = Number(values.price.replace(/,/g, ''));
    if (!values.price || Number.isNaN(amount) || amount <= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['price'],
        message: 'Enter a price greater than 0, or mark the course as free',
      });
    }
  });

export type CourseDetailsFormValues = z.infer<typeof courseDetailsSchema>;

export const COURSE_DETAILS_DEFAULTS: CourseDetailsFormValues = {
  coverImage: null,
  title: '',
  description: '',
  category: '',
  estimatedDuration: '',
  currency: 'NGN',
  isFree: false,
  price: '',
  learningObjectives: '',
  requirements: '',
  certificate: false,
  accessTier: 'free',
  instructorName: '',
};

const splitLines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export function toCreateCoursePayload(
  values: CourseDetailsFormValues,
  status: CourseStatus,
  modules: ModuleDraft[] = [],
): CreateCoursePayload {
  return {
    title: values.title,
    description: values.description,
    categoryId: values.category || null,
    estimatedDuration: values.estimatedDuration,
    modules ,
    pricing: values.isFree
      ? { kind: 'free' }
      : { kind: 'paid', amount: Number(values.price.replace(/,/g, '')), currency: values.currency },
    learningObjectives: splitLines(values.learningObjectives),
    requirements: splitLines(values.requirements),
    issuesCertificate: values.certificate,
    coverImage: values.coverImage,
    status,
    accessTier: values.accessTier,
    instructorName: values.instructorName,
  };
}
