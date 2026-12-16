import { z } from "zod";
import { STAFF_ROLES, type StaffRole } from "./auth.contract";

/**
 * Request and response shapes for `/admin/settings/*`, `/admin/data/*` and `/admin/audit-log*`.
 *
 * Swagger documents the request bodies but none of the responses, so each response schema is
 * tolerant: it accepts the likely field names (and a plain array or a `{ items | data }` page),
 * then normalises to one clean type. Tighten these once real responses have been checked.
 */

/* ---------- Helpers ---------- */

const str = z.string().nullish();
const num = z.coerce.number().nullish();
const bool = z.boolean().nullish();

const role = z.string().transform((r): StaffRole => {
  const upper = r.toUpperCase().replace(/[\s-]+/g, "_");
  if (upper === "OWNER") return "SUPER_ADMIN";
  return (STAFF_ROLES as readonly string[]).includes(upper) ? (upper as StaffRole) : "OTHER";
});

const profile = z.looseObject({ displayName: str, avatarUrl: str }).nullish();

/** Somebody on the team, as it appears inside other records (actor, added by, invited by…). */
export interface StaffPerson {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  role?: StaffRole;
}

const rawPerson = z.looseObject({
  id: str,
  userId: str,
  email: str,
  name: str,
  displayName: str,
  avatarUrl: str,
  role: role.nullish(),
  profile,
  user: z.looseObject({ id: str, email: str, role: role.nullish(), profile }).nullish(),
});

function toPerson(p: z.infer<typeof rawPerson> | null | undefined): StaffPerson | null {
  if (!p) return null;
  const id = p.userId ?? p.user?.id ?? p.id;
  if (!id) return null;
  const email = p.email ?? p.user?.email ?? undefined;
  const name = p.name ?? p.displayName ?? p.profile?.displayName ?? p.user?.profile?.displayName ?? email?.split("@")[0] ?? "Unknown";
  const avatarUrl = p.avatarUrl ?? p.profile?.avatarUrl ?? p.user?.profile?.avatarUrl ?? undefined;
  return { id, name, email, avatarUrl, role: p.role ?? p.user?.role ?? undefined };
}

export const staffPersonSchema = rawPerson.transform(toPerson);

/** `{ SUPER_ADMIN: 1 }` or `[{ role: "SUPER_ADMIN", count: 1 }]` → a plain record. */
const countMap = z
  .union([
    z.record(z.string(), z.coerce.number()),
    z.array(z.looseObject({ key: str, role: str, area: str, adminId: str, id: str, count: z.coerce.number() })),
  ])
  .nullish()
  .transform((v): Record<string, number> => {
    if (!v) return {};
    if (!Array.isArray(v)) return v;
    return Object.fromEntries(v.map((e) => [e.key ?? e.role ?? e.area ?? e.adminId ?? e.id ?? "", e.count]));
  });

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  /** The whole body, for endpoints that put counts next to the rows. */
  extra: Record<string, unknown>;
}

const meta = z.looseObject({ page: num, pageSize: num, limit: num, total: num, totalItems: num, count: num, totalPages: num }).nullish();

/** A plain array, or `{ items | data | results | rows, total, page, pageSize, … }` (meta inline or under `meta`). */
export function pageOf<T extends z.ZodType>(item: T) {
  return z
    .union([
      z.array(item),
      z.looseObject({
        items: z.array(item).nullish(),
        data: z.array(item).nullish(),
        results: z.array(item).nullish(),
        rows: z.array(item).nullish(),
        page: num,
        pageSize: num,
        limit: num,
        total: num,
        totalItems: num,
        count: num,
        totalPages: num,
        meta,
      }),
    ])
    .transform((v): Page<z.infer<T>> => {
      if (Array.isArray(v)) return { items: v, page: 1, pageSize: Math.max(v.length, 1), total: v.length, totalPages: 1, extra: {} };
      const items = v.items ?? v.data ?? v.results ?? v.rows ?? [];
      const m = v.meta ?? {};
      const total = v.total ?? v.totalItems ?? m.total ?? m.totalItems ?? v.count ?? m.count ?? items.length;
      const pageSize = v.pageSize ?? v.limit ?? m.pageSize ?? m.limit ?? Math.max(items.length, 1);
      const page = v.page ?? m.page ?? 1;
      const totalPages = v.totalPages ?? m.totalPages ?? Math.max(1, Math.ceil(total / pageSize));
      return { items, page, pageSize, total, totalPages, extra: v };
    });
}

/** A plain array, or the array under `items | data | results`. */
function listOf<T extends z.ZodType>(item: T) {
  return pageOf(item).transform((p) => p.items);
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
  q?: string;
}

/* ---------- General ---------- */

export const HOME_TABS = ["HUB", "FOR_YOU", "FOLLOWING"] as const;
export type HomeTab = (typeof HOME_TABS)[number];

export interface GeneralSettings {
  communityName: string;
  tagline: string;
  supportEmail: string;
  homeTimezone: string;
  defaultHomeTab: HomeTab;
  welcomeMessage: string;
  welcomeMessageEnabled: boolean;
  tooltipsTourEnabled: boolean;
  /** HTML. */
  guidelines: string;
  guidelinesUpdatedAt?: string;
  guidelinesUpdatedBy?: StaffPerson | null;
}

/** `UpdateGeneralSettingsDto`: send changed fields only. */
export type UpdateGeneralInput = Partial<Omit<GeneralSettings, "guidelinesUpdatedAt" | "guidelinesUpdatedBy">>;

export const generalSettingsSchema = z
  .preprocess(
    (v) => (typeof v === "object" && v !== null && "settings" in v ? (v as { settings: unknown }).settings : v),
    z.looseObject({
      communityName: str,
      tagline: str,
      supportEmail: str,
      homeTimezone: str,
      defaultHomeTab: str,
      welcomeMessage: str,
      welcomeMessageEnabled: bool,
      tooltipsTourEnabled: bool,
      guidelines: str,
      guidelinesUpdatedAt: str,
      updatedAt: str,
      guidelinesUpdatedBy: z.union([z.string(), rawPerson]).nullish(),
    }),
  )
  .transform(
    (s): GeneralSettings => ({
      communityName: s.communityName ?? "",
      tagline: s.tagline ?? "",
      supportEmail: s.supportEmail ?? "",
      homeTimezone: s.homeTimezone ?? "Africa/Lagos",
      defaultHomeTab: (HOME_TABS as readonly string[]).includes(s.defaultHomeTab ?? "") ? (s.defaultHomeTab as HomeTab) : "HUB",
      welcomeMessage: s.welcomeMessage ?? "",
      welcomeMessageEnabled: s.welcomeMessageEnabled ?? true,
      tooltipsTourEnabled: s.tooltipsTourEnabled ?? true,
      guidelines: s.guidelines ?? "",
      guidelinesUpdatedAt: s.guidelinesUpdatedAt ?? s.updatedAt ?? undefined,
      guidelinesUpdatedBy:
        typeof s.guidelinesUpdatedBy === "string" ? { id: s.guidelinesUpdatedBy, name: s.guidelinesUpdatedBy } : toPerson(s.guidelinesUpdatedBy),
    }),
  );

/* ---------- Admin users and invites ---------- */

/** Roles an invite or a role change can give. `MEMBER` removes admin access. */
export type GrantableRole = "ADMIN" | "MODERATOR" | "EDITOR";

export interface SettingsAdmin {
  /** The user id (what `PATCH /admin/settings/admins/{userId}/role` takes). */
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: StaffRole;
  lastActiveAt: string | null;
  addedBy: StaffPerson | null;
  joinedAt?: string;
}

const adminRow = rawPerson
  .extend({
    lastActiveAt: str,
    lastSeenAt: str,
    lastLoginAt: str,
    addedBy: rawPerson.nullish(),
    invitedBy: rawPerson.nullish(),
    addedById: str,
    adminSince: str,
    roleGrantedAt: str,
    createdAt: str,
  })
  .transform((a): SettingsAdmin | null => {
    const p = toPerson(a);
    if (!p) return null;
    return {
      id: p.id,
      name: p.name,
      email: p.email ?? "",
      avatarUrl: p.avatarUrl,
      role: p.role ?? "OTHER",
      lastActiveAt: a.lastActiveAt ?? a.lastSeenAt ?? a.lastLoginAt ?? null,
      addedBy: toPerson(a.addedBy ?? a.invitedBy) ?? (a.addedById ? { id: a.addedById, name: "Someone" } : null),
      joinedAt: a.adminSince ?? a.roleGrantedAt ?? a.createdAt ?? undefined,
    };
  });

export interface AdminsPage extends Omit<Page<SettingsAdmin>, "extra"> {
  roleCounts: Partial<Record<StaffRole, number>>;
}

export const adminsPageSchema = pageOf(adminRow).transform((p): AdminsPage => {
  const e = p.extra as { roleCounts?: unknown; counts?: unknown; byRole?: unknown };
  const counts = countMap.safeParse(e.roleCounts ?? (e.counts as { role?: unknown } | undefined)?.role ?? e.counts ?? e.byRole);
  const roleCounts: Partial<Record<StaffRole, number>> = {};
  for (const [k, n] of Object.entries(counts.success ? counts.data : {})) {
    const r = role.safeParse(k);
    if (r.success) roleCounts[r.data] = (roleCounts[r.data] ?? 0) + n;
  }
  return { items: p.items.filter((a): a is SettingsAdmin => a !== null), page: p.page, pageSize: p.pageSize, total: p.total, totalPages: p.totalPages, roleCounts };
});

export interface AdminInvite {
  id: string;
  email: string;
  role: GrantableRole;
  invitedAt: string;
  expiresAt?: string;
  expired: boolean;
  invitedBy: StaffPerson | null;
  /** Only returned when the invite is created or resent. */
  link?: string;
}

const grantable = z.string().transform((r): GrantableRole => {
  const u = r.toUpperCase();
  return u === "ADMIN" || u === "EDITOR" ? u : "MODERATOR";
});

export const inviteSchema = z
  .preprocess(
    (v) => (typeof v === "object" && v !== null && "invite" in v ? { ...(v as { invite: object }).invite, ...v } : v),
    z.looseObject({
      id: z.string(),
      email: z.string(),
      role: grantable,
      createdAt: str,
      invitedAt: str,
      sentAt: str,
      expiresAt: str,
      expired: bool,
      isExpired: bool,
      invitedBy: rawPerson.nullish(),
      createdBy: rawPerson.nullish(),
      link: str,
      url: str,
      inviteUrl: str,
      inviteLink: str,
      acceptUrl: str,
      acceptLink: str,
      token: str,
    }),
  )
  .transform(
    (i): AdminInvite => ({
      id: i.id,
      email: i.email,
      role: i.role,
      invitedAt: i.invitedAt ?? i.sentAt ?? i.createdAt ?? new Date(0).toISOString(),
      expiresAt: i.expiresAt ?? undefined,
      expired: i.expired ?? i.isExpired ?? false,
      invitedBy: toPerson(i.invitedBy ?? i.createdBy),
      link: i.link ?? i.inviteLink ?? i.inviteUrl ?? i.acceptUrl ?? i.acceptLink ?? i.url ?? undefined,
    }),
  );

export const inviteListSchema = listOf(inviteSchema);

/* ---------- Safety ---------- */

export const SENSITIVITIES = ["OFF", "LOW", "MEDIUM", "HIGH"] as const;
export type CrisisSensitivity = (typeof SENSITIVITIES)[number];

export interface SafetySettings {
  crisisSensitivity: CrisisSensitivity;
  /** null alerts every Moderator, Admin and the Owner. */
  crisisAlertUserId: string | null;
  crisisAlertUser: StaffPerson | null;
  alsoAlertOwner: boolean;
}

export type UpdateSafetyInput = Partial<Pick<SafetySettings, "crisisSensitivity" | "crisisAlertUserId" | "alsoAlertOwner">>;

export const safetySettingsSchema = z
  .looseObject({
    crisisSensitivity: str,
    crisisAlertUserId: str,
    crisisAlertUser: rawPerson.nullish(),
    alsoAlertOwner: bool,
  })
  .transform(
    (s): SafetySettings => ({
      crisisSensitivity: (SENSITIVITIES as readonly string[]).includes(s.crisisSensitivity?.toUpperCase() ?? "")
        ? (s.crisisSensitivity!.toUpperCase() as CrisisSensitivity)
        : "MEDIUM",
      crisisAlertUserId: s.crisisAlertUserId ?? toPerson(s.crisisAlertUser)?.id ?? null,
      crisisAlertUser: toPerson(s.crisisAlertUser),
      alsoAlertOwner: s.alsoAlertOwner ?? false,
    }),
  );

export interface CrisisResource {
  id: string;
  region: string;
  name: string;
  contact: string;
  hours: string;
  sortOrder: number;
  isActive: boolean;
}

/** `CrisisResourceDto`. */
export interface CrisisResourceInput {
  region: string;
  name: string;
  contact: string;
  hours?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export const crisisResourceSchema = z
  .looseObject({ id: z.string(), region: str, name: str, contact: str, hours: str, sortOrder: num, isActive: bool })
  .transform(
    (r): CrisisResource => ({
      id: r.id,
      region: r.region ?? "",
      name: r.name ?? "",
      contact: r.contact ?? "",
      hours: r.hours ?? "",
      sortOrder: r.sortOrder ?? 0,
      isActive: r.isActive ?? true,
    }),
  );

export const crisisResourceListSchema = listOf(crisisResourceSchema).transform((list) => [...list].sort((a, b) => a.sortOrder - b.sortOrder));

export interface ReportReason {
  id: string;
  label: string;
  isActive: boolean;
  sortOrder: number;
  /** "Something else": always last, not part of a reorder. */
  isCatchAll: boolean;
}

const CATCH_ALL = /^(other|something[\s_-]*else)$/i;

export const reportReasonSchema = z
  .looseObject({ id: z.string(), label: str, name: str, key: str, code: str, isActive: bool, sortOrder: num, position: num, isSystem: bool, isDefault: bool })
  .transform((r): ReportReason => {
    const label = r.label ?? r.name ?? r.key ?? "";
    return {
      id: r.id,
      label,
      isActive: r.isActive ?? true,
      sortOrder: r.sortOrder ?? r.position ?? 0,
      isCatchAll: CATCH_ALL.test(label) || CATCH_ALL.test(r.key ?? "") || CATCH_ALL.test(r.code ?? ""),
    };
  });

export const reportReasonListSchema = listOf(reportReasonSchema).transform((list) =>
  [...list].sort((a, b) => Number(a.isCatchAll) - Number(b.isCatchAll) || a.sortOrder - b.sortOrder),
);

/* ---------- Data ---------- */

/** The API's names: profiles = members, engagement = likes, RSVPs and attendance. */
export const EXPORT_SECTIONS = ["profiles", "posts", "engagement", "payments"] as const;
export type ExportSection = (typeof EXPORT_SECTIONS)[number];

/** `CreateExportDto`. Dates are ISO; omit for "all time". */
export interface CreateExportInput {
  sections: ExportSection[];
  format: "csv" | "json";
  from?: string;
  to?: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export interface DataExport {
  id: string;
  status: string;
  /** True once the files can be downloaded. */
  ready: boolean;
  failed: boolean;
  sections: string[];
  format: string;
  createdAt: string;
  completedAt?: string;
  requestedBy: StaffPerson | null;
  /** Download links, valid for 24 hours after the export is ready. */
  files: Array<{ name: string; url: string }>;
  /** Why it failed, when the API says. */
  error?: string;
}

const fileLink = z.union([
  z.string().transform((url) => ({ name: url.split("?")[0]!.split("/").pop() ?? "export", url })),
  z.looseObject({ url: str, downloadUrl: str, name: str, section: str, fileName: str }).transform((f) => {
    const url = f.url ?? f.downloadUrl ?? "";
    return { name: f.name ?? f.fileName ?? f.section ?? url.split("?")[0]!.split("/").pop() ?? "export", url };
  }),
]);

export const dataExportSchema = z
  .looseObject({
    id: z.string(),
    status: str,
    sections: z.array(z.string()).nullish(),
    format: str,
    createdAt: str,
    completedAt: str,
    readyAt: str,
    requestedBy: rawPerson.nullish(),
    createdBy: rawPerson.nullish(),
    files: z.array(fileLink).nullish(),
    downloads: z.array(fileLink).nullish(),
    downloadUrl: str,
    url: str,
    error: z.unknown().optional(),
    errorMessage: str,
    failureReason: str,
    reason: str,
  })
  .transform((x): DataExport => {
    const status = (x.status ?? "PENDING").toUpperCase();
    const files = (x.files ?? x.downloads ?? []).filter((f) => f.url);
    const single = x.downloadUrl ?? x.url;
    if (single && files.length === 0) files.push({ name: single.split("?")[0]!.split("/").pop() ?? "export", url: single });
    return {
      id: x.id,
      status,
      ready: /READY|DONE|COMPLETE|SUCCE/.test(status) || files.length > 0,
      failed: /FAIL|ERROR/.test(status),
      sections: x.sections ?? [],
      format: (x.format ?? "csv").toLowerCase(),
      createdAt: x.createdAt ?? new Date(0).toISOString(),
      completedAt: x.completedAt ?? x.readyAt ?? undefined,
      requestedBy: toPerson(x.requestedBy ?? x.createdBy),
      files,
      error:
        x.errorMessage ??
        x.failureReason ??
        x.reason ??
        (typeof x.error === "string" ? x.error : isRecord(x.error) && typeof x.error.message === "string" ? x.error.message : undefined),
    };
  });

export const dataExportListSchema = listOf(dataExportSchema);

export type ErasureStatus = "PENDING" | "COMPLETED" | "CANCELLED";

export interface ErasureRequest {
  id: string;
  userId?: string;
  name: string;
  email: string;
  avatarUrl?: string;
  requestedAt: string;
  dueAt: string;
  status: ErasureStatus;
  completedAt?: string;
  overdue: boolean;
}

const DAY = 86_400_000;

export const erasureRequestSchema = z
  .looseObject({
    id: z.string(),
    userId: str,
    user: rawPerson.nullish(),
    email: str,
    name: str,
    requestedAt: str,
    createdAt: str,
    dueAt: str,
    dueBy: str,
    status: str,
    completedAt: str,
    erasedAt: str,
    overdue: bool,
    isOverdue: bool,
  })
  .transform((r): ErasureRequest => {
    const who = toPerson(r.user);
    const requestedAt = r.requestedAt ?? r.createdAt ?? new Date(0).toISOString();
    const status = (r.status ?? "PENDING").toUpperCase();
    return {
      id: r.id,
      userId: r.userId ?? who?.id,
      // Once erased the user may be gone; fall back to what the request kept.
      name: r.name ?? who?.name ?? "Erased member",
      email: r.email ?? who?.email ?? "",
      avatarUrl: who?.avatarUrl,
      requestedAt,
      dueAt: r.dueAt ?? r.dueBy ?? new Date(new Date(requestedAt).getTime() + 30 * DAY).toISOString(),
      status: status === "COMPLETED" || status === "CANCELLED" ? status : "PENDING",
      completedAt: r.completedAt ?? r.erasedAt ?? undefined,
      overdue: r.overdue ?? r.isOverdue ?? false,
    };
  });

export interface ErasurePage extends Omit<Page<ErasureRequest>, "extra"> {
  overdue: number;
}

export const erasurePageSchema = pageOf(erasureRequestSchema).transform((p): ErasurePage => {
  const e = p.extra as { overdue?: unknown; overdueCount?: unknown; counts?: { overdue?: unknown } };
  const overdue = Number(e.overdueCount ?? e.counts?.overdue ?? (typeof e.overdue === "number" ? e.overdue : NaN));
  return { items: p.items, page: p.page, pageSize: p.pageSize, total: p.total, totalPages: p.totalPages, overdue: Number.isFinite(overdue) ? overdue : p.items.filter((r) => r.overdue).length };
});

/** What erasure deletes and what stays. Shown as label → outcome rows. */
export const erasurePreviewSchema = z.unknown().transform((v): Array<[string, string]> => {
  const rows: Array<[string, string]> = [];
  const label = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
  const add = (items: unknown, outcome: string) => {
    if (Array.isArray(items)) for (const i of items) rows.push([typeof i === "string" ? i : label(String((i as { label?: string; name?: string })?.label ?? (i as { name?: string })?.name ?? "")), outcome]);
    else if (items && typeof items === "object")
      for (const [k, n] of Object.entries(items)) rows.push([label(k), typeof n === "number" ? `${outcome} (${n})` : typeof n === "string" ? n : outcome]);
  };
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    add(o.deletes ?? o.deleted ?? o.willDelete, "Deleted");
    add(o.keeps ?? o.kept ?? o.retained ?? o.stays, "Kept");
    add(o.anonymises ?? o.anonymised ?? o.anonymized, "Anonymised");
  }
  return rows.filter(([k]) => k);
});

/* ---------- Audit log ---------- */

export const AUDIT_AREAS = [
  "SETTINGS",
  "ADMIN_USERS",
  "DATA",
  "MODERATION",
  "CONTENT",
  "SPACES",
  "EVENTS",
  "ANNOUNCEMENTS",
  "LEARNING",
  "LIFESTYLE",
  "DIRECTORY",
  "HELP_CENTRE",
  "REWARDS",
  "PAYMENTS",
  "ACCOUNTS",
] as const;
export type AuditArea = (typeof AUDIT_AREAS)[number];

export interface AuditQuery extends PageQuery {
  area?: AuditArea;
  adminId?: string;
  /** ISO. */
  from?: string;
  to?: string;
}

export interface AuditEntry {
  id: string;
  area: AuditArea | "OTHER";
  /** Machine action, e.g. "settings.general.update", used to pick an icon. */
  action: string;
  title: string;
  /** "Low to Medium", "CSV · 2,102 members". */
  change: string;
  actor: StaffPerson | null;
  at: string;
  sensitive: boolean;
  detail?: string;
}

/* ---------- Audit "From and to" in words ---------- */

/** Field names that read badly when split mechanically. */
const FIELD_LABEL: Record<string, string> = {
  alsoAlertOwner: "Also alert the Owner",
  crisisAlertUserId: "Who gets the alert",
  crisisSensitivity: "Flagging",
  isActive: "Switched on",
  welcomeMessageEnabled: "Welcome message",
  tooltipsTourEnabled: "Tooltips tour",
  defaultHomeTab: "Opening tab",
  homeTimezone: "Time zone",
  sortOrder: "Position",
  supportEmail: "Support email",
};

/** `crisisAlertUserId` → "Crisis alert user", `role` → "Role". */
function fieldLabel(key: string): string {
  if (FIELD_LABEL[key]) return FIELD_LABEL[key];
  const words = key
    .replace(/Id$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase();
  return words ? words[0]!.toUpperCase() + words.slice(1) : key;
}

/** Strings the API stores as JSON come back as objects for comparing. */
function parsed(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const t = v.trim();
  if (!/^[[{]/.test(t)) return v;
  try {
    return JSON.parse(t);
  } catch {
    return v;
  }
}


/** One value in words: On/Off, "Moderator" for MODERATOR, quoted and shortened text. */
function valueText(v: unknown, key?: string): string {
  if (v === null || v === undefined || v === "") return key === "crisisAlertUserId" ? "Everyone" : "empty";
  if (typeof v === "boolean") return v ? "On" : "Off";
  // Raw ids mean nothing to a reader; the entry has no names to swap in.
  if (typeof v === "string" && key && /Id$/.test(key)) return key === "crisisAlertUserId" ? "One admin" : "another record";
  if (typeof v === "number") return v.toLocaleString("en-GB");
  if (Array.isArray(v)) return v.length === 0 ? "none" : v.every((x) => typeof x !== "object") ? v.map((x) => valueText(x)).join(", ") : `${v.length} items`;
  if (isRecord(v)) return `${Object.keys(v).length} fields`;
  const text = String(v);
  if (/^[A-Z][A-Z0-9_]+$/.test(text)) return text[0] + text.slice(1).toLowerCase().replace(/_/g, " ");
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return new Date(text).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
  return text.length > 40 ? `“${text.slice(0, 38)}…”` : key && /name|title|label|tagline|message|guidelines|region|hours|contact/i.test(key) ? `“${text}”` : text;
}

/**
 * Turns an audit entry's before/after into a short line people can read:
 * `{"role":"MODERATOR"}` → `{"role":"EDITOR"}` becomes "Role: Moderator → Editor";
 * something added lists its first few fields; several changes are joined with " · ".
 */
export function describeChange(beforeRaw: unknown, afterRaw: unknown): string {
  const before = parsed(beforeRaw);
  const after = parsed(afterRaw);
  if (!isRecord(before) && !isRecord(after)) {
    if ((before === undefined || before === null) && (after === undefined || after === null)) return "";
    return `${valueText(before)} → ${valueText(after)}`;
  }
  const b = isRecord(before) ? before : {};
  const a = isRecord(after) ? after : {};
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !/^(id|createdAt|updatedAt)$/.test(k));
  const added = !isRecord(before);
  const removed = !isRecord(after);
  const parts = keys
    .filter((k) => added || removed || JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) =>
      added ? `${fieldLabel(k)}: ${valueText(a[k], k)}` : removed ? `${fieldLabel(k)}: ${valueText(b[k], k)}` : `${fieldLabel(k)}: ${valueText(b[k], k)} → ${valueText(a[k], k)}`
    );
  if (parts.length === 0) return removed ? "Removed" : "No visible change";
  const shown = parts.slice(0, 3).join(" · ");
  return parts.length > 3 ? `${shown} · +${parts.length - 3} more` : shown;
}

const sentence = (action: string) => {
  const s = action.split(/[._:]/).filter(Boolean).join(" ").toLowerCase();
  return s ? s[0]!.toUpperCase() + s.slice(1) : "Change";
};

export const auditEntrySchema = z
  .looseObject({
    id: z.string(),
    area: str,
    action: str,
    title: str,
    summary: str,
    description: str,
    message: str,
    change: str,
    before: z.unknown().optional(),
    after: z.unknown().optional(),
    from: z.unknown().optional(),
    to: z.unknown().optional(),
    actor: rawPerson.nullish(),
    admin: rawPerson.nullish(),
    user: rawPerson.nullish(),
    actorId: str,
    adminId: str,
    createdAt: str,
    at: str,
    sensitive: bool,
    isSensitive: bool,
    danger: bool,
    detail: str,
    reason: str,
    note: str,
  })
  .transform((e): AuditEntry => {
    const area = (e.area ?? "").toUpperCase();
    const action = e.action ?? "";
    const before = e.before ?? e.from;
    const after = e.after ?? e.to;
    const change = e.change ?? (before !== undefined || after !== undefined ? describeChange(before, after) : (e.description ?? ""));
    const actor = toPerson(e.actor ?? e.admin ?? e.user) ?? (e.actorId ?? e.adminId ? { id: (e.actorId ?? e.adminId)!, name: "Admin" } : null);
    return {
      id: e.id,
      area: (AUDIT_AREAS as readonly string[]).includes(area) ? (area as AuditArea) : "OTHER",
      action,
      title: e.title ?? e.summary ?? e.message ?? sentence(action),
      change,
      actor,
      at: e.createdAt ?? e.at ?? new Date(0).toISOString(),
      sensitive: e.sensitive ?? e.isSensitive ?? e.danger ?? /unmask|erase|remove|delete/i.test(action),
      detail: e.detail ?? e.reason ?? e.note ?? undefined,
    };
  });

export interface AuditPage extends Omit<Page<AuditEntry>, "extra"> {
  areaCounts: Partial<Record<AuditArea, number>>;
  /** Admins who appear in the log, with how many entries each has under the current filters. */
  admins: Array<StaffPerson & { count: number }>;
}

const adminCount = z
  .looseObject({ count: z.coerce.number(), admin: rawPerson.nullish(), actor: rawPerson.nullish(), adminId: str, actorId: str, name: str, id: str, email: str, profile })
  .transform((c) => {
    const p = toPerson(c.admin ?? c.actor) ?? toPerson({ ...c, id: c.adminId ?? c.actorId ?? c.id } as z.infer<typeof rawPerson>);
    return p ? { ...p, count: c.count } : null;
  });

export const auditPageSchema = pageOf(auditEntrySchema).transform((p): AuditPage => {
  const e = p.extra as { counts?: { area?: unknown; areas?: unknown; admin?: unknown; admins?: unknown }; areaCounts?: unknown; byArea?: unknown; adminCounts?: unknown; byAdmin?: unknown; admins?: unknown };
  const areas = countMap.safeParse(e.areaCounts ?? e.byArea ?? e.counts?.area ?? e.counts?.areas);
  const areaCounts: Partial<Record<AuditArea, number>> = {};
  for (const [k, n] of Object.entries(areas.success ? areas.data : {})) {
    const key = k.toUpperCase();
    if ((AUDIT_AREAS as readonly string[]).includes(key)) areaCounts[key as AuditArea] = n;
  }
  const rawAdmins = e.adminCounts ?? e.byAdmin ?? e.counts?.admin ?? e.counts?.admins ?? e.admins;
  const parsedAdmins = z.array(adminCount).safeParse(rawAdmins);
  let admins = parsedAdmins.success ? parsedAdmins.data.filter((a): a is StaffPerson & { count: number } => a !== null) : [];
  if (!parsedAdmins.success) {
    // `{ [adminId]: count }`: names come from the rows on this page where possible.
    const map = countMap.safeParse(rawAdmins);
    if (map.success)
      admins = Object.entries(map.data).map(([id, count]) => ({ ...(p.items.find((i) => i.actor?.id === id)?.actor ?? { id, name: "Admin" }), count }));
  }
  return { items: p.items, page: p.page, pageSize: p.pageSize, total: p.total, totalPages: p.totalPages, areaCounts, admins };
});

export interface AdminAuditStats {
  total: number;
  last30: number;
  sensitive: number;
  /** Only filled in for the Owner. */
  unmasks: number;
}

export interface AdminAuditPage {
  admin: SettingsAdmin | null;
  stats: AdminAuditStats;
  entries: AuditPage;
}

export const adminAuditSchema = z
  .looseObject({
    admin: z.unknown().optional(),
    user: z.unknown().optional(),
    counts: z.looseObject({ total: num, last30Days: num, last30: num, sensitive: num, unmasks: num }).nullish(),
    stats: z.looseObject({ total: num, last30Days: num, last30: num, sensitive: num, unmasks: num }).nullish(),
    entries: z.unknown().optional(),
  })
  .transform((v, ctx): AdminAuditPage => {
    const c = v.counts ?? v.stats ?? {};
    // Entries may be nested (`entries: { items, … }`) or be the page itself.
    const entries = auditPageSchema.safeParse(v.entries ?? v);
    if (!entries.success) {
      ctx.addIssue({ code: "custom", message: "No audit entries in the response" });
      return z.NEVER;
    }
    const admin = adminRow.safeParse(v.admin ?? v.user);
    return {
      admin: admin.success ? admin.data : null,
      stats: { total: c.total ?? entries.data.total, last30: c.last30Days ?? c.last30 ?? 0, sensitive: c.sensitive ?? 0, unmasks: c.unmasks ?? 0 },
      entries: entries.data,
    };
  });

/* ---------- Loose readers (undocumented responses) ---------- */

type Loose = Record<string, unknown>;
const at = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((cur, k) => (isRecord(cur) ? cur[k] : undefined), o);
function text(o: unknown, ...paths: string[]): string | undefined {
  for (const p of paths) {
    const v = at(o, p);
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number") return String(v);
  }
  return undefined;
}
function count(o: unknown, ...paths: string[]): number | undefined {
  for (const p of paths) {
    const v = at(o, p);
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) return Number(v);
  }
  return undefined;
}
const unwrap = (v: unknown): Loose => (isRecord(v) && isRecord(v.data) ? v.data : isRecord(v) ? v : {});
function rowsOf(v: unknown, ...paths: string[]): unknown[] {
  for (const p of [...paths, "items", "data", "results", "rows"]) {
    const x = at(v, p);
    if (Array.isArray(x)) return x;
  }
  return Array.isArray(v) ? v : [];
}

/* ---------- Export estimate ---------- */

export interface ExportEstimate {
  members: number;
  /** Rows per section. */
  rows: Partial<Record<ExportSection, number>>;
  /** Rough size, as the API words it ("about 4 MB") or worked out from bytes. */
  sizeLabel?: string;
}

function bytesLabel(n: number | undefined): string | undefined {
  if (n === undefined) return undefined;
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 ** 2) return `about ${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `about ${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`;
  return `about ${(n / 1024 ** 3).toFixed(1)} GB`;
}

export const exportEstimateSchema = z.unknown().transform((raw): ExportEstimate => {
  const v = unwrap(raw);
  const src = at(v, "rows") ?? at(v, "sections") ?? at(v, "rowsPerSection") ?? {};
  const rows: ExportEstimate["rows"] = {};
  if (Array.isArray(src)) {
    for (const e of src) {
      const k = text(e, "section", "key", "name") as ExportSection | undefined;
      const n = count(e, "rows", "count");
      if (k && n !== undefined) rows[k] = n;
    }
  } else if (isRecord(src)) {
    for (const [k, n] of Object.entries(src)) {
      const c = typeof n === "number" ? n : count(n, "rows", "count");
      if (c !== undefined) rows[k as ExportSection] = c;
    }
  }
  return {
    members: count(v, "members", "memberCount", "profiles") ?? rows.profiles ?? 0,
    rows,
    sizeLabel: text(v, "sizeLabel", "approxSize", "estimatedSize") ?? bytesLabel(count(v, "sizeBytes", "approxBytes", "estimatedBytes", "bytes")),
  };
});

/* ---------- Member import ---------- */

/** One CSV row, in the API's field names. */
export interface ImportRowInput {
  email?: string;
  name?: string;
  handle?: string;
  /** FREE, BABY, BOSS or LEADER (or the label). Empty = Free. */
  plan?: string;
  city?: string;
  country?: string;
  industry?: string;
}

export interface ImportInput {
  rows: ImportRowInput[];
  /** Email each new member a welcome with a temporary password. Default true. */
  sendEmails?: boolean;
}

export type ImportRowOutcome = "create" | "skip" | "error";

export interface ImportRowReport {
  /** 1-based row number in the file. */
  row: number;
  email?: string;
  outcome: ImportRowOutcome;
  /** Why it was skipped or failed, or a warning (e.g. "handle taken, dropped"). */
  message?: string;
}

export interface ImportSummary {
  total: number;
  created: number;
  skipped: number;
  failed: number;
  rows: ImportRowReport[];
}

function outcomeOf(v: string | undefined): ImportRowOutcome {
  const l = (v ?? "").toLowerCase();
  if (/skip|exist|duplicate/.test(l)) return "skip";
  if (/error|invalid|fail|reject/.test(l)) return "error";
  return "create";
}

function toRowReport(v: unknown, i: number): ImportRowReport {
  const messages = at(v, "warnings") ?? at(v, "errors") ?? at(v, "messages");
  return {
    row: count(v, "row", "rowNumber", "index", "line") ?? i + 1,
    email: text(v, "email", "input.email"),
    outcome: outcomeOf(text(v, "outcome", "result", "status", "action")),
    message: text(v, "message", "reason", "error") ?? (Array.isArray(messages) ? messages.map(String).join("; ") || undefined : undefined),
  };
}

function toSummary(v: unknown): ImportSummary {
  const s = at(v, "summary") ?? at(v, "counts") ?? v;
  const rows = rowsOf(v, "rows", "report", "results", "preview").map(toRowReport);
  const tally = (o: ImportRowOutcome) => rows.filter((r) => r.outcome === o).length;
  return {
    total: count(s, "total", "rows", "totalRows") ?? rows.length,
    created: count(s, "created", "willCreate", "toCreate", "new", "imported") ?? tally("create"),
    skipped: count(s, "skipped", "willSkip", "existing", "duplicates") ?? tally("skip"),
    failed: count(s, "failed", "invalid", "errors", "errorCount") ?? tally("error"),
    rows,
  };
}

export const importPreviewSchema = z.unknown().transform((v) => toSummary(unwrap(v)));

export type ImportStatus = "queued" | "running" | "done" | "failed";

export interface DataImport extends ImportSummary {
  id: string;
  status: ImportStatus;
  createdAt: string;
  finishedAt?: string;
  by: StaffPerson | null;
}

function importStatus(v: string | undefined): ImportStatus {
  const l = (v ?? "").toLowerCase();
  if (/fail|error/.test(l)) return "failed";
  if (/done|complete|finish|succe/.test(l)) return "done";
  if (/run|process|progress/.test(l)) return "running";
  return "queued";
}

export function toImport(raw: unknown): DataImport {
  const v = unwrap(raw);
  const person = at(v, "createdBy") ?? at(v, "requestedBy") ?? at(v, "admin");
  return {
    ...toSummary(v),
    id: text(v, "id", "importId") ?? "",
    status: importStatus(text(v, "status")),
    createdAt: text(v, "createdAt", "startedAt") ?? new Date(0).toISOString(),
    finishedAt: text(v, "finishedAt", "completedAt"),
    by: isRecord(person) ? toPerson(rawPerson.safeParse(person).data) : null,
  };
}

export const dataImportSchema = z.unknown().transform(toImport);
export const dataImportListSchema = z.unknown().transform((v) => rowsOf(v, "imports").map(toImport));

/* ---------- Branding ---------- */

export interface Branding {
  /** #RRGGBB */
  primaryColor: string;
  logoUrl?: string;
  iconUrl?: string;
}

export interface UpdateBrandingInput {
  primaryColor?: string;
  /** A confirmed BRANDING_IMAGE upload id; null removes the logo. */
  logoUploadId?: string | null;
  iconUploadId?: string | null;
}

export const brandingSchema = z.unknown().transform((raw): Branding => {
  const v = unwrap(raw);
  return {
    primaryColor: text(v, "primaryColor", "primaryColour", "color", "brandColor") ?? "#7c3aed",
    logoUrl: text(v, "logoUrl", "logo.url", "logoUpload.url", "logo"),
    iconUrl: text(v, "iconUrl", "appIconUrl", "icon.url", "iconUpload.url", "icon"),
  };
});

/* ---------- Crisis keywords ---------- */

export const CRISIS_CATEGORIES = ["HOPELESSNESS", "SELF_HARM", "UNSAFE_AT_HOME"] as const;
export type CrisisCategory = (typeof CRISIS_CATEGORIES)[number];
export type KeywordStrength = "STRONG" | "MODERATE";

export interface CrisisKeyword {
  id: string;
  /** Stored normalised: lowercase, no punctuation. */
  phrase: string;
  category: CrisisCategory;
  /** STRONG phrases are clear on their own; MODERATE ones need company. */
  strength: KeywordStrength;
  isActive: boolean;
}

export interface CrisisKeywordInput {
  phrase: string;
  category: CrisisCategory;
  strength?: KeywordStrength;
}

const toKeyword = (v: unknown): CrisisKeyword => {
  const cat = (text(v, "category") ?? "").toUpperCase();
  return {
    id: text(v, "id") ?? "",
    phrase: text(v, "phrase", "keyword", "text") ?? "",
    category: (CRISIS_CATEGORIES as readonly string[]).includes(cat) ? (cat as CrisisCategory) : "HOPELESSNESS",
    strength: (text(v, "strength") ?? "").toUpperCase() === "STRONG" ? "STRONG" : "MODERATE",
    isActive: (at(v, "isActive") ?? at(v, "active") ?? at(v, "enabled")) !== false,
  };
};

export const crisisKeywordSchema = z.unknown().transform((v) => toKeyword(unwrap(v)));
export const crisisKeywordListSchema = z.unknown().transform((v) =>
  rowsOf(v, "keywords", "phrases").map(toKeyword).sort((a, b) => a.phrase.localeCompare(b.phrase))
);
