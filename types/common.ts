export type Currency = 'NGN' | 'USD';

/** Spec §3.1 `profiles.membership_tier` / `spaces.minimum_tier`. */
export type MembershipTier = 'free' | 'insider' | 'inner_circle';

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface SelectOption<TValue extends string = string> {
  value: TValue;
  label: string;
}

export interface Trend {
  /** Percentage change vs the previous period. Negative = decline. */
  changePercent: number;
  periodLabel: string;
}
