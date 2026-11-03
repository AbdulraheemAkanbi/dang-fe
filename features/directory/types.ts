import type { PlanId } from "@/features/members/types";

export type BusinessStatus = "verified" | "unverified" | "archived" | "rejected";
export type BusinessScope = "all" | "verified" | "unverified" | "archived";
export type VerificationState = "pending" | "changes" | "rejected";
export type WaitingFilter = "any" | "2" | "5" | "7";

export interface Owner {
  name: string;
  avatarUrl?: string;
  plan: PlanId;
  since: string;
  /** Members-store id when the owner exists there. */
  memberId?: string;
  otherBusinesses: number;
  moderation: "clean" | "warned";
}

export interface Verification {
  state: VerificationState;
  /** "First submission", "Changed the business name". */
  checking: string;
  submittedAt: string;
  /** When we sent it back (needs changes) or closed it (rejected). */
  closedAt?: string;
  /** What we told the owner. */
  note?: string;
}

export interface Business {
  id: string;
  name: string;
  /** Tile colour. */
  color: string;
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
  cac: string;
  cacChecked: boolean;
  proofFile: string;
  proofUploadedAt: string;
  ownerMatches: boolean;
  views: number;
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
  scopeCounts: Record<BusinessScope, number>;
  industryCounts: Record<string, number>;
  cityCounts: Record<string, number>;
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
  stateCounts: Record<VerificationState, number>;
  industryCounts: Record<string, number>;
  waitingCounts: Record<WaitingFilter, number>;
  now: number;
}

export interface DirectoryStats {
  businesses: number;
  businessesChange: number;
  verified: number;
  verifiedChange: number;
  waiting: number;
  waitingChange: number;
  views: number;
  viewsChange: number;
  servicesCount: number;
}

/* ---------------- Services ---------------- */

export type ServiceStatus = "official" | "suggested" | "retired";

export interface Service {
  id: string;
  name: string;
  category: string;
  status: ServiceStatus;
  /** Number of businesses offering it. */
  uses: number;
}

export interface ServiceFilters {
  scope: "official" | "suggested";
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
  scopeCounts: { official: number; suggested: number };
  categoryCounts: Record<string, number>;
}
