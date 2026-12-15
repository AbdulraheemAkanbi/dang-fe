import type { SelectOption } from '@/types/common';
import type { CourseFilters } from '../schemas/course-filters.schema';
import type { CourseTier, NamedRef } from '../types';

/** Starting list for the category picker; `GET /admin/learning/categories` adds the ones in use. Categories are free text on the API, so id = name. */
export const CATEGORIES: readonly NamedRef[] = ['Finance', 'Career', 'Business', 'Wellness', 'Faith', 'Relationships'].map((name) => ({ id: name, name }));

export const CATEGORY_OPTIONS = CATEGORIES.map((r) => ({ value: r.id, label: r.name }));

export const TIER_LABELS: Readonly<Record<CourseTier, string>> = {
  free: 'Free',
  baby: 'DANG Baby',
  boss: 'DANG Boss',
  leader: 'DANG Leader',
  inner_circle: 'Inner Circle',
};

export const TIER_OPTIONS: SelectOption<CourseTier>[] = (Object.entries(TIER_LABELS) as [CourseTier, string][]).map(([value, label]) => ({ value, label }));

/** Learners' plans (the API has no Inner Circle filter for learners). */
export const LEARNER_TIER_OPTIONS = TIER_OPTIONS.filter((o) => o.value !== 'inner_circle');

export const PRICE_OPTIONS: SelectOption<Exclude<CourseFilters['price'], ''>>[] = [
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
];

export const STATUS_OPTIONS: SelectOption<Exclude<CourseFilters['status'], ''>>[] = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
];

export const CURRENCY_OPTIONS: SelectOption[] = [
  { value: 'NGN', label: 'NGN' },
  { value: 'USD', label: 'USD' },
];
