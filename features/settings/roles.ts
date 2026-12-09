import type { AuditArea, GrantableRole } from "@/services";
import type { AuditRange, SettingsRole } from "./types";

export const ROLES: SettingsRole[] = ["SUPER_ADMIN", "ADMIN", "MODERATOR", "EDITOR"];
export const GRANTABLE: GrantableRole[] = ["ADMIN", "MODERATOR", "EDITOR"];

export const ROLE_NAME: Record<SettingsRole, string> = { SUPER_ADMIN: "Owner", ADMIN: "Admin", MODERATOR: "Moderator", EDITOR: "Editor" };

export const ROLE_REACH: Record<SettingsRole, string> = {
  SUPER_ADMIN: "Everything, including billing and deleting the community",
  ADMIN: "Everything except billing and removing the owner",
  MODERATOR: "Moderation, reports, crisis signals and the action log",
  EDITOR: "Content, events, courses and the directory. No member data",
};

/** Short version for pickers. */
export const ROLE_SHORT: Record<GrantableRole, string> = {
  ADMIN: "Everything except billing",
  MODERATOR: "Reports, crisis signals, the action log",
  EDITOR: "Content, events, courses, directory",
};

export const ROLE_INVITE_NOTE: Record<GrantableRole, string> = {
  ADMIN: "Admin sees everything except billing. They can invite other admins, and change Moderators and Editors.",
  MODERATOR: "Moderator sees reports, crisis signals and the action log. No member data, no settings, no billing.",
  EDITOR: "Editor works on content, events, courses and the directory. No member data, no settings, no billing.",
};

export const AREA_LABEL: Record<AuditArea | "OTHER", string> = {
  SETTINGS: "Settings",
  ADMIN_USERS: "Admin users",
  DATA: "Data",
  MODERATION: "Moderation",
  CONTENT: "Content",
  SPACES: "Spaces",
  EVENTS: "Events",
  ANNOUNCEMENTS: "Announcements",
  LEARNING: "Learning Hub",
  LIFESTYLE: "DANG Lifestyle",
  DIRECTORY: "Directory",
  HELP_CENTRE: "Help Centre",
  REWARDS: "Rewards",
  PAYMENTS: "Payments",
  ACCOUNTS: "Accounts",
  OTHER: "Other",
};

const DAY = 86_400_000;

/** Start of a range as ISO, or undefined for "all". "Today" starts at Lagos midnight (UTC+1). */
export function rangeFrom(range: AuditRange, now: number): string | undefined {
  if (range === "all") return undefined;
  if (range === "today") {
    const lagos = now + 3_600_000;
    return new Date(lagos - (lagos % DAY) - 3_600_000).toISOString();
  }
  return new Date(now - (range === "7d" ? 7 : 30) * DAY).toISOString();
}
