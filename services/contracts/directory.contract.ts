import { z } from "zod";
import type { PlanId } from "@/features/members/types";
import type {
  Business,
  BusinessList,
  BusinessStatus,
  DirectoryFilterOptions,
  DirectoryReasons,
  DirectoryStats,
  FilterOption,
  HistoryEntry,
  Reason,
  Service,
  ServiceList,
  ServiceStatus,
  Verification,
  VerificationList,
  VerificationState,
} from "@/features/directory/types";
import { at, body, bool, countsOf, facet, isObj, num, pageInfo, rows, str } from "./moderation.contract";

/**
 * Shapes for `/admin/directory/*`. Swagger documents the request bodies but no responses, so each
 * one is read with tolerant normalisers into the Directory screens' types. Tighten these once real
 * payloads have been seen.
 */

const iso = (o: unknown, ...paths: string[]) => str(o, ...paths) ?? new Date(0).toISOString();

export const STATE_CODE: Record<VerificationState, "PENDING" | "NEEDS_CHANGES" | "REJECTED"> = {
  pending: "PENDING",
  changes: "NEEDS_CHANGES",
  rejected: "REJECTED",
};
export const SERVICE_STATUS_CODE: Record<ServiceStatus, "OFFICIAL" | "SUGGESTED" | "RETIRED"> = {
  official: "OFFICIAL",
  suggested: "SUGGESTED",
  retired: "RETIRED",
};

/** The API's reason codes, with the labels the design used. `/reasons` overrides the labels when it sends them. */
export const CHANGES_REASONS: Reason[] = [
  { code: "REGISTRATION_MISMATCH", label: "Something does not match the registration" },
  { code: "DOCUMENT_UNREADABLE", label: "A document is unreadable" },
  { code: "LOGO_UNUSABLE", label: "The logo cannot be used" },
  { code: "SERVICES_MISMATCH", label: "Services do not match the description" },
  { code: "OTHER", label: "Something else" },
];
export const REJECT_REASONS: Reason[] = [
  { code: "CATEGORY_NOT_ALLOWED", label: "The business type is not allowed in the directory" },
  { code: "DOCUMENTS_NOT_VALID", label: "The registration could not be verified" },
  { code: "NOT_A_REAL_BUSINESS", label: "It doesn’t look like a real business" },
  { code: "OWNER_MISMATCH", label: "The owner doesn’t match the account" },
  { code: "DUPLICATE", label: "Duplicate of a business already listed" },
  { code: "OTHER", label: "Something else" },
];

const TILE_COLORS = ["#e2683c", "#6660e0", "#e07b10", "#1f9d83", "#2f6fe0", "#d6479b", "#8a3fe0", "#1fae5b", "#c2410c", "#dc2626"];
/** The API stores no tile colour, so pick a stable one from the name. */
export function colorFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TILE_COLORS[h % TILE_COLORS.length]!;
}

const PLAN: Record<string, PlanId> = { FREE: "free", BABY: "baby", BOSS: "boss", LEADER: "leader", INNER_CIRCLE: "leader" };
const planOf = (v: string | undefined): PlanId => PLAN[(v ?? "").toUpperCase()] ?? "free";

function stateOf(v: string | undefined): VerificationState | undefined {
  const s = (v ?? "").toUpperCase();
  if (s === "PENDING" || s === "OPEN" || s === "IN_REVIEW") return "pending";
  if (s === "NEEDS_CHANGES" || s === "CHANGES_REQUESTED" || s === "CHANGES") return "changes";
  if (s === "REJECTED") return "rejected";
  return undefined;
}

function statusOf(v: unknown, verification?: Verification): BusinessStatus {
  const s = (str(v, "status", "state", "listingStatus") ?? "").toUpperCase();
  if (s === "ARCHIVED" || bool(v, "archived", "isArchived") || str(v, "archivedAt")) return "archived";
  if (s === "REJECTED") return "rejected";
  if (s === "VERIFIED" || bool(v, "verified", "isVerified") || str(v, "verifiedAt")) return "verified";
  if (verification?.state === "rejected" && s !== "UNVERIFIED" && s !== "LISTED") return "rejected";
  return "unverified";
}

const names = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => (typeof x === "string" ? x : (str(x, "name", "label", "service.name", "title") ?? "")))
    .filter(Boolean);

const KIND_LABEL: Record<string, string> = {
  INITIAL: "First submission",
  FIRST: "First submission",
  NEW: "First submission",
  CHANGE: "A change to a verified business",
  CHANGE_REQUEST: "A change to a verified business",
  APPEAL: "An appeal",
  RESUBMISSION: "Sent back with fixes",
};

function changeText(v: unknown): string | undefined {
  const changes = at(v, "changes") ?? at(v, "changedFields") ?? at(v, "pendingChanges");
  if (Array.isArray(changes) && changes.length) {
    const fields = changes.map((c) => (typeof c === "string" ? c : (str(c, "field", "label", "name") ?? ""))).filter(Boolean);
    if (fields.length) return `Changed the ${fields.join(" and ").toLowerCase()}`;
  }
  if (isObj(changes)) {
    const fields = Object.keys(changes);
    if (fields.length) return `Changed the ${fields.join(" and ").toLowerCase()}`;
  }
  return undefined;
}

export function toVerification(v: unknown): Verification | undefined {
  if (!isObj(v)) return undefined;
  const state = stateOf(str(v, "status", "state"));
  if (!state) return undefined;
  const kind = (str(v, "kind", "type", "requestType") ?? "").toUpperCase();
  return {
    id: str(v, "id", "requestId", "verificationId") ?? "",
    state,
    checking: str(v, "checking", "summary", "whatIsBeingChecked", "label") ?? changeText(v) ?? KIND_LABEL[kind] ?? "First submission",
    submittedAt: iso(v, "submittedAt", "createdAt", "requestedAt"),
    closedAt: str(v, "decidedAt", "reviewedAt", "closedAt", "rejectedAt", "changesRequestedAt", "sentBackAt"),
    note: str(v, "note", "reviewNote", "decisionNote", "staffNote", "message"),
    cac: str(v, "cacNumber", "cac", "registrationNumber"),
    proofFile: str(v, "proof.fileName", "proof.filename", "proof.name", "proofFileName", "proofDocument.fileName", "proofUpload.fileName"),
    proofUploadedAt: str(v, "proof.uploadedAt", "proof.createdAt", "proofUploadedAt"),
    cacChecked: bool(v, "cacChecked", "cacVerified", "registryMatch", "checks.cac"),
    ownerMatches: bool(v, "ownerMatches", "ownerNameMatches", "checks.owner"),
  };
}

function toHistory(v: unknown, i: number): HistoryEntry {
  return {
    id: str(v, "id") ?? String(i),
    at: iso(v, "at", "createdAt", "decidedAt", "date"),
    label: str(v, "label", "title", "summary", "action", "status", "outcome") ?? "Update",
    by: str(v, "by.displayName", "by.name", "actor.displayName", "actor.name", "staff.displayName", "staff.name", "byName"),
    note: str(v, "note", "reason", "message"),
  };
}

/**
 * A business row or detail. `/verifications` rows wrap the business in `business` and keep the
 * request fields at the top level; both shapes end up here.
 */
export function toBusiness(raw: unknown, request?: unknown): Business {
  const v = isObj(at(raw, "business")) ? at(raw, "business") : raw;
  const reqSource = request ?? at(raw, "verification") ?? at(raw, "openVerification") ?? at(raw, "pendingVerification") ?? at(raw, "latestVerification") ?? at(raw, "verificationRequest");
  const verification = toVerification(reqSource);
  const name = str(v, "name", "businessName", "submitted.name") ?? "Untitled business";
  const owner = at(v, "owner") ?? at(raw, "owner") ?? at(v, "user") ?? {};
  const ownerName = str(owner, "displayName", "name", "fullName") ?? "Member";
  const services = names(at(v, "services") ?? at(v, "serviceNames"));
  const history = rows(at(raw, "history") ?? at(raw, "verificationHistory") ?? at(v, "history") ?? []).map(toHistory);
  return {
    id: str(v, "id", "businessId") ?? str(raw, "businessId") ?? "",
    name,
    color: colorFor(name),
    logoUrl: str(v, "logoUrl", "logo.url", "logoImageUrl", "imageUrl", "logo"),
    tagline: str(v, "tagline"),
    industry: str(v, "industry", "industry.name") ?? "—",
    city: str(v, "city", "location.city") ?? "—",
    country: str(v, "country", "location.country") ?? "",
    services,
    description: str(v, "description", "about") ?? "",
    owner: {
      memberId: str(owner, "id", "userId", "memberId") ?? str(v, "ownerId"),
      name: ownerName,
      avatarUrl: str(owner, "avatarUrl", "photoUrl", "avatar"),
      plan: planOf(str(owner, "tier", "plan", "membershipTier", "membership.tier")),
      since: str(owner, "memberSince", "joinedAt", "createdAt"),
      otherBusinesses: num(owner, "otherBusinesses", "otherBusinessCount") ?? (num(owner, "businessCount", "businesses") !== undefined ? Math.max(0, (num(owner, "businessCount", "businesses") ?? 1) - 1) : undefined),
      moderation: (() => {
        const m = str(owner, "moderation", "moderationStatus", "moderationHistory");
        const strikes = num(owner, "warnings", "strikes", "warningCount");
        if (m) return m.toUpperCase() === "CLEAN" ? "clean" : "warned";
        if (strikes !== undefined) return strikes > 0 ? "warned" : "clean";
        return undefined;
      })(),
      membershipActive: bool(owner, "membershipActive", "isActive", "active"),
    },
    addedAt: iso(v, "createdAt", "addedAt", "listedAt"),
    status: request ? (statusOf(v) === "verified" ? "verified" : verification?.state === "rejected" ? "rejected" : statusOf(v)) : statusOf(v, verification),
    verification,
    website: str(v, "websiteUrl", "website") ?? "",
    instagram: str(v, "instagram") ?? "",
    phone: str(v, "phone") ?? "",
    email: str(v, "email") ?? "",
    whatsapp: str(v, "whatsapp") ?? "",
    views: num(v, "views", "profileViews", "viewCount", "insights.views", "stats.views") ?? num(raw, "views", "viewsThisMonth") ?? 0,
    history,
  };
}

/** A verification request (list row or detail): the business, with the request as `verification`. */
export function toRequest(raw: unknown): Business {
  const b = toBusiness(raw, raw);
  // The request's `submitted` details (a change request) win over the live business fields.
  const submitted = at(raw, "submitted") ?? at(raw, "proposed") ?? at(raw, "details");
  if (isObj(submitted)) {
    const s = toBusiness(submitted);
    return {
      ...b,
      name: str(submitted, "name") ? s.name : b.name,
      color: str(submitted, "name") ? s.color : b.color,
      industry: str(submitted, "industry") ? s.industry : b.industry,
      city: str(submitted, "city") ? s.city : b.city,
      country: str(submitted, "country") ? s.country : b.country,
      services: s.services.length ? s.services : b.services,
      description: s.description || b.description,
      logoUrl: s.logoUrl ?? b.logoUrl,
    };
  }
  return b;
}

const SCOPES = ["all", "verified", "unverified", "archived"] as const;

export const businessListSchema = z.unknown().transform((raw): BusinessList => {
  const v = body(raw);
  const items = rows(raw).map((x) => toBusiness(x));
  const counts = countsOf(facet(v, "tabCounts", "tabs", "counts"), (k) => k.toLowerCase());
  const scopeCounts: BusinessList["scopeCounts"] = {};
  for (const s of SCOPES) if (counts[s] !== undefined) scopeCounts[s] = counts[s];
  return { items, ...pageInfo(v, items.length), scopeCounts };
});

export const businessSchema = z.unknown().transform((raw) => toBusiness(body(raw)));

export const verificationListSchema = z.unknown().transform((raw): Omit<VerificationList, "now"> => {
  const v = body(raw);
  const items = rows(raw).map(toRequest);
  const counts = countsOf(facet(v, "statusCounts", "tabCounts", "tabs", "counts"), (k) => stateOf(k) ?? k.toLowerCase());
  const stateCounts: VerificationList["stateCounts"] = {};
  for (const s of ["pending", "changes", "rejected"] as const) if (counts[s] !== undefined) stateCounts[s] = counts[s];
  const w = at(v, "waitingCounts");
  const waitingCounts: VerificationList["waitingCounts"] = {};
  for (const d of ["2", "5", "7"] as const) {
    const n = num(w, `over${d}Days`, d);
    if (n !== undefined) waitingCounts[d] = n;
  }
  return { items, ...pageInfo(v, items.length), stateCounts, waitingCounts };
});

export const requestSchema = z.unknown().transform((raw) => toRequest(body(raw)));

export const proofLinkSchema = z.unknown().transform((raw) => {
  const v = body(raw);
  return { url: str(v, "url", "downloadUrl", "link") ?? "", fileName: str(v, "fileName", "filename", "name"), contentType: str(v, "contentType", "mimeType") };
});

export const statsSchema = z.unknown().transform((raw): DirectoryStats => {
  const v = body(raw);
  const pick = (k: string, ...alts: string[]) => num(v, k, `${k}.value`, `${k}.total`, ...alts) ?? 0;
  const change = (k: string, ...alts: string[]) => num(v, `${k}.change`, `${k}.delta`, `${k}Change`, `${k}Delta`, ...alts);
  return {
    businesses: pick("businesses", "totalBusinesses", "total"),
    businessesChange: change("businesses"),
    verified: pick("verified", "verifiedBusinesses"),
    verifiedChange: change("verified"),
    waiting: pick("waitingOnYou", "waiting", "pending", "pendingVerifications"),
    waitingChange: change("waitingOnYou") ?? change("waiting"),
    views: pick("profileViewsThisMonth", "profileViews", "views", "viewsThisMonth"),
    viewsChange: num(v, "profileViewsThisMonth.changePercent", "profileViews.changePercent", "viewsChangePercent") ?? change("profileViewsThisMonth") ?? change("profileViews"),
    servicesCount: pick("services", "servicesCount", "officialServices"),
  };
});

const option = (x: unknown): FilterOption | null => {
  if (typeof x === "string") return { value: x };
  const value = str(x, "name", "value", "label", "key", "industry", "city", "category");
  return value ? { value, count: num(x, "count", "total", "businesses") } : null;
};
const options = (v: unknown): FilterOption[] => {
  if (isObj(v) && !Array.isArray(v)) return Object.entries(countsOf(v)).map(([value, count]) => ({ value, count }));
  return rows(v).map(option).filter((x): x is FilterOption => x !== null);
};

export const filtersSchema = z.unknown().transform((raw): DirectoryFilterOptions => {
  const v = body(raw);
  const cityRaw = at(v, "cities") ?? at(v, "countries") ?? [];
  let countries: DirectoryFilterOptions["countries"] = [];
  if (Array.isArray(cityRaw) && cityRaw.some((c) => isObj(c) && Array.isArray(c.cities))) {
    countries = cityRaw.map((c) => ({ country: str(c, "country", "name", "label") ?? "", cities: options(at(c, "cities")) }));
  } else if (isObj(cityRaw) && Object.values(cityRaw).some(Array.isArray)) {
    countries = Object.entries(cityRaw).map(([country, list]) => ({ country, cities: options(list) }));
  } else {
    const flat = rows(cityRaw);
    const byCountry = new Map<string, FilterOption[]>();
    for (const c of flat) {
      const o = option(c);
      if (!o) continue;
      const country = str(c, "country") ?? "";
      byCountry.set(country, [...(byCountry.get(country) ?? []), o]);
    }
    countries = [...byCountry].map(([country, cities]) => ({ country, cities }));
  }
  return {
    industries: options(at(v, "industries") ?? []),
    countries,
    categories: options(at(v, "categories") ?? at(v, "serviceCategories") ?? []),
  };
});

const reasons = (v: unknown, fallback: Reason[]): Reason[] => {
  const list = rows(v)
    .map((x): Reason | null => {
      if (typeof x === "string") return fallback.find((f) => f.code === x) ?? { code: x, label: x };
      const code = str(x, "code", "value", "key", "id");
      return code ? { code, label: str(x, "label", "name", "title") ?? fallback.find((f) => f.code === code)?.label ?? code } : null;
    })
    .filter((x): x is Reason => x !== null);
  return list.length ? list : fallback;
};

export const reasonsSchema = z.unknown().transform((raw): DirectoryReasons => {
  const v = body(raw);
  return { changes: reasons(at(v, "changes") ?? at(v, "requestChanges") ?? [], CHANGES_REASONS), reject: reasons(at(v, "reject") ?? at(v, "rejections") ?? [], REJECT_REASONS) };
});

function serviceStatusOf(v: string | undefined): ServiceStatus {
  const s = (v ?? "").toUpperCase();
  return s === "SUGGESTED" ? "suggested" : s === "RETIRED" ? "retired" : "official";
}

export function toService(v: unknown): Service {
  const sample = rows(at(v, "businesses") ?? at(v, "sampleBusinesses") ?? []);
  return {
    id: str(v, "id") ?? "",
    name: str(v, "name", "label") ?? "Service",
    category: str(v, "category", "category.name") ?? "—",
    status: serviceStatusOf(str(v, "status", "state")),
    uses: num(v, "businessCount", "businessesUsing", "uses", "usageCount", "businesses", "_count.businesses") ?? sample.length,
    businesses: sample.length ? sample.map((b) => toBusiness(b)) : undefined,
  };
}

export const serviceListSchema = z.unknown().transform((raw): ServiceList => {
  const v = body(raw);
  const items = rows(raw).map(toService);
  const counts = countsOf(facet(v, "statusCounts", "tabCounts", "tabs", "counts"), (k) => serviceStatusOf(k));
  const scopeCounts: ServiceList["scopeCounts"] = {};
  for (const s of ["official", "suggested", "retired"] as const) if (counts[s] !== undefined) scopeCounts[s] = counts[s];
  return { items, ...pageInfo(v, items.length), scopeCounts };
});

export const serviceSchema = z.unknown().transform((raw) => toService(body(raw)));

export const mergeResultSchema = z.unknown().transform((raw) => {
  const v = body(raw);
  const service = toService(at(v, "service") ?? at(v, "target") ?? v);
  return { service, moved: num(v, "moved", "businessesMoved", "movedBusinesses", "updated") };
});
