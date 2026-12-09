import type { AdminInvite, AuditArea, SettingsAdmin, StaffRole } from "@/services";

/** The four roles as the Settings screens name them. The API's SUPER_ADMIN is the Owner. */
export type SettingsRole = Exclude<StaffRole, "OTHER">;

export type AuditRange = "today" | "7d" | "30d" | "all";

export interface AuditFilters {
  search: string;
  area: AuditArea | "all";
  whoId: string;
  range: AuditRange;
  page: number;
  pageSize: number;
}

export type AdminAuditFilters = Omit<AuditFilters, "whoId">;

/** Active admins and open invites, filtered the same way. */
export interface AdminList {
  active: SettingsAdmin[];
  invited: AdminInvite[];
  /** "" = every role. */
  roleCounts: Partial<Record<SettingsRole | "", number>>;
  now: number;
}
