import { z } from 'zod';

export const PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

export const courseFiltersSchema = z.object({
  search: z.string().catch(''),
  category: z.string().catch(''),
  instructor: z.string().catch(''),
  accessTier: z.enum(['', 'free', 'baby', 'boss', 'leader', 'inner_circle']).catch(''),
  price: z.enum(['', 'free', 'paid']).catch(''),
  status: z.enum(['', 'published', 'draft']).catch(''),
  page: z.coerce.number().int().min(1).catch(1),
  pageSize: z.coerce
    .number()
    .refine((n): n is (typeof PAGE_SIZES)[number] => (PAGE_SIZES as readonly number[]).includes(n))
    .catch(DEFAULT_PAGE_SIZE),
});

/** Single source of truth for the Courses table query — also what lives in the URL. */
export type CourseFilters = z.infer<typeof courseFiltersSchema>;

export const DEFAULT_COURSE_FILTERS: CourseFilters = courseFiltersSchema.parse({});

export function parseCourseFilters(params: URLSearchParams): CourseFilters {
  return courseFiltersSchema.parse(Object.fromEntries(params));
}

/** Only non-default values are written to the URL, so links stay short. */
export function serializeCourseFilters(filters: CourseFilters): string {
  const params = new URLSearchParams();
  (Object.keys(filters) as (keyof CourseFilters)[]).forEach((key) => {
    if (filters[key] !== DEFAULT_COURSE_FILTERS[key]) params.set(key, String(filters[key]));
  });
  return params.toString();
}
