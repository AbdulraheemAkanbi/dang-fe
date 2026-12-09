export type AdminRole = "owner" | "admin" | "moderator" | "editor";
export type OpeningTab = "hub" | "for_you" | "following";
export type Sensitivity = "off" | "low" | "medium" | "high";

export interface GeneralSettings {
  communityName: string;
  description: string;
  supportEmail: string;
  timezone: string;
  openingTab: OpeningTab;
  welcomeMessage: string;
  tooltips: boolean;
  guidelines: string;
  guidelinesUpdatedAt: string;
  guidelinesUpdatedBy: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: AdminRole;
  /** ISO, or null for "Now". */
  lastActiveAt: string | null;
  addedById: string | null;
  /** ISO date they became an admin. */
  joinedAt: string;
}

export interface Invite {
  id: string;
  name: string;
  email: string;
  role: Exclude<AdminRole, "owner">;
  invitedAt: string;
  invitedById: string;
}

export interface AdminList {
  active: AdminUser[];
  invited: Invite[];
  roleCounts: Record<AdminRole | "", number>;
  now: number;
}

export interface CrisisResource {
  id: "ng" | "uk" | "dang";
  region: string;
  /** Organisation name, empty until set. */
  name: string;
  contact: string;
  hours: string;
  /** "Inside DANG" can be edited but never switched off. */
  builtIn?: boolean;
}

export interface ReportReasonSetting {
  id: string;
  label: string;
  /** "Something else" stays at the bottom. */
  pinnedLast?: boolean;
}

export interface SafetySettings {
  resources: CrisisResource[];
  reasons: ReportReasonSetting[];
  sensitivity: Sensitivity;
  alertAdminId: string;
  alsoAlertOwner: boolean;
}

export type ExportPart = "profiles" | "posts" | "engagement" | "payments";
export type ExportRange = "all" | "year" | "12m" | "30d" | "custom";

export interface DeletionRequest {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  memberId?: string;
  askedAt: string;
  status: "waiting" | "done";
  completedAt?: string;
}

export interface DataOverview {
  members: number;
  lastExport: { at: string; byId: string; members: number } | null;
  deletions: DeletionRequest[];
}

export type AuditArea = "settings" | "admins" | "directory" | "exports" | "deletions";

export type AuditIcon =
  | "export"
  | "settings"
  | "admin"
  | "delete"
  | "role"
  | "colour"
  | "merge"
  | "verify"
  | "directory"
  | "unmask"
  | "crisis"
  | "phone"
  | "edit"
  | "remove_admin";

/** The Settings tab an entry belongs to, shown as "Area" on an admin's own log. */
export type AuditSection = "general" | "safety" | "admins" | "data" | "directory";

export interface AuditEntry {
  id: string;
  area: AuditArea;
  section: AuditSection;
  icon: AuditIcon;
  title: string;
  /** "Low to Medium", "CSV · 2,102 members". */
  change: string;
  whoId: string;
  at: string;
  danger?: boolean;
  detail?: string;
}

export interface AuditFilters {
  search: string;
  area: AuditArea | "all";
  whoId: string;
  range: "today" | "7d" | "30d" | "all";
  page: number;
  pageSize: number;
}

export interface AdminAuditFilters {
  search: string;
  section: AuditSection | "all";
  range: AuditFilters["range"];
  page: number;
  pageSize: number;
}

export interface AdminAuditPerson {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: AdminRole;
  joinedAt: string;
  lastActiveAt: string | null;
}

export interface AdminAudit {
  admin: AdminAuditPerson;
  stats: { total: number; last30: number; sensitive: number; unmasks: number };
  items: AuditEntry[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  sectionCounts: Record<AuditSection | "all", number>;
  now: number;
}

export interface AuditList {
  items: AuditEntry[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  areaCounts: Record<AuditArea | "all", number>;
  whoCounts: Record<string, number>;
  now: number;
}
