import type { MembershipTier, SelectOption } from '@/types/common';
import type { CourseFilters } from '../schemas/course-filters.schema';
import type { NamedRef } from '../types';

/** Static until `GET /learning/categories` & `/instructors` exist. */
export const CATEGORIES: readonly NamedRef[] = [
  { id: 'finance', name: 'Finance' },
  { id: 'career', name: 'Career' },
  { id: 'business', name: 'Business' },
  { id: 'wellness', name: 'Wellness' },
  { id: 'faith', name: 'Faith' },
  { id: 'relationships', name: 'Relationships' },
];

export const INSTRUCTORS: readonly NamedRef[] = [
  { id: 'ins-1', name: 'Amara Okafor' },
  { id: 'ins-2', name: 'Tolu Adeyemi' },
  { id: 'ins-3', name: 'Chioma Nwosu' },
  { id: 'ins-4', name: 'Zainab Bello' },
];

const toOptions = (refs: readonly NamedRef[]): SelectOption[] =>
  refs.map((r) => ({ value: r.id, label: r.name }));

export const CATEGORY_OPTIONS = toOptions(CATEGORIES);
export const INSTRUCTOR_OPTIONS = toOptions(INSTRUCTORS);

export const TIER_LABELS: Readonly<Record<MembershipTier, string>> = {
  free: 'Free',
  insider: 'DANG Insider',
  inner_circle: 'Inner Circle',
};

export const TIER_OPTIONS: SelectOption<MembershipTier>[] = (
  Object.entries(TIER_LABELS) as [MembershipTier, string][]
).map(([value, label]) => ({ value, label }));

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
