import type { PlanId } from "@/features/members/types";

export type BusinessStatus = "verified" | "unverified" | "archived" | "rejected";
export type BusinessScope = "all" | "verified" | "unverified" | "archived";
export type VerificationState = "pending" | "changes" | "rejected";
export type WaitingFilter = "any" | "2" | "5" | "7";

export interface Owner {
  /** Member id (links to `/members/{id}`). */
  memberId?: string;
  name: string;
  avatarUrl?: string;
  plan: PlanId;
  since?: string;
  /** Only when the API sends them. */
  otherBusinesses?: number;
  moderation?: "clean" | "warned";
  membershipActive?: boolean;
}

export interface Verification {
  /** The request id: verify / ask for changes / reject act on this. */
  id: string;
  state: VerificationState;
  /** "First submission", "Changed the business name". */
  checking: string;
  submittedAt: string;
  /** When we sent it back (needs changes) or closed it (rejected). */
  closedAt?: string;
  /** What we told the owner. */
  note?: string;
  /** Proof submitted with the request. */
  cac?: string;
  proofFile?: string;
  proofUploadedAt?: string;
  cacChecked?: boolean;
  ownerMatches?: boolean;
}

export interface HistoryEntry {
  id: string;
  at: string;
  label: string;
  by?: string;
  note?: string;
}

export interface Business {
  id: string;
  name: string;
  /** Tile colour (derived from the name: the API stores none). */
  color: string;
  logoUrl?: string;
  tagline?: string;
  industry: string;
  city: string;
  country: string;
  services: string[];
  description: string;
  owner: Owner;
  addedAt: string;
  status: BusinessStatus;
  verification?: Verification;
  website: string;
  instagram: string;
  phone: string;
  email: string;
  whatsapp: string;
  views: number;
  history: HistoryEntry[];
}

export interface BusinessFilters {
  scope: BusinessScope;
  search: string;
  industry: string;
  city: string;
  page: number;
  pageSize: number;
}

export interface BusinessList {
  items: Business[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  scopeCounts: Partial<Record<BusinessScope, number>>;
}

export interface VerificationFilters {
  state: VerificationState;
  search: string;
  industry: string;
  waiting: WaitingFilter;
  page: number;
  pageSize: number;
}

export interface VerificationList {
  items: Business[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  stateCounts: Partial<Record<VerificationState, number>>;
  /** Requests waiting longer than 2 / 5 / 7 days. */
  waitingCounts: Partial<Record<WaitingFilter, number>>;
  now: number;
}

export interface DirectoryStats {
  businesses: number;
  businessesChange?: number;
  verified: number;
  verifiedChange?: number;
  waiting: number;
  waitingChange?: number;
  views: number;
  viewsChange?: number;
  servicesCount: number;
}

export interface FilterOption {
  value: string;
  count?: number;
}

export interface DirectoryFilterOptions {
  industries: FilterOption[];
  /** Cities grouped by country. */
  countries: { country: string; cities: FilterOption[] }[];
  categories: FilterOption[];
}

export interface Reason {
  code: string;
  label: string;
}

export interface DirectoryReasons {
  changes: Reason[];
  reject: Reason[];
}

export type MessageChannel = "IN_APP" | "EMAIL" | "BOTH";

/* ---------------- Services ---------------- */

export type ServiceStatus = "official" | "suggested" | "retired";

export interface Service {
  id: string;
  name: string;
  category: string;
  status: ServiceStatus;
  /** Number of businesses offering it. */
  uses: number;
  /** A few businesses using it, when the API sends them. */
  businesses?: Business[];
}

export interface ServiceFilters {
  scope: ServiceStatus;
  search: string;
  category: string;
  page: number;
  pageSize: number;
}

export interface ServiceList {
  items: Service[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  scopeCounts: Partial<Record<ServiceStatus, number>>;
}
