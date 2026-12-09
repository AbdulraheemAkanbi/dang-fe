import { CURRENT_ADMIN } from "@/config/current-admin";
import type { AdminRole, AdminUser, AuditArea, AuditEntry, AuditIcon, AuditSection, DeletionRequest, GeneralSettings, Invite, SafetySettings } from "./mock-types";

const DAY = 86_400_000;
const NOW = Date.now();
/** Clock time in Lagos (UTC+1, no DST) `days` ago. */
const at = (days: number, hh: number, mm = 0) => {
  const d = new Date(NOW - days * DAY);
  d.setUTCHours(hh - 1, mm, 0, 0);
  return d.toISOString();
};
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
const on = (date: string, hh = 10, mm = 0) => new Date(`${date}T${String(hh - 1).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00.000Z`).toISOString();

export const ME_ID = "me";
export const OWNER_ID = "ifedayo";
/** Size of the live community (the members mock only holds a sample). */
export const MEMBER_COUNT = 2102;

export const ROLE_LABEL: Record<AdminRole, string> = { owner: "Owner", admin: "Admin", moderator: "Moderator", editor: "Editor" };
export const ROLE_REACH: Record<AdminRole, string> = {
  owner: "Everything, including billing and deleting the community",
  admin: "Everything except billing and removing the owner",
  moderator: "Moderation, reports, crisis signals and the action log",
  editor: "Content, events, courses and the directory. No member data",
};
/** Short version for pickers. */
export const ROLE_SHORT: Record<Exclude<AdminRole, "owner">, string> = {
  admin: "Everything except billing",
  moderator: "Reports, crisis signals, the action log",
  editor: "Content, events, courses, directory",
};
export const ROLE_INVITE_NOTE: Record<Exclude<AdminRole, "owner">, string> = {
  admin: "Admin sees everything except billing. They can invite and remove other admins, but not the owner.",
  moderator: "Moderator sees reports, crisis signals and the action log. No member data, no settings, no billing.",
  editor: "Editor works on content, events, courses and the directory. No member data, no settings, no billing.",
};

export const adminStore: AdminUser[] = [
  { id: "ifedayo", name: "Ifedayo Agoro", email: "ifedayo@dangcommunity.com", avatarUrl: "/images/signin-image-12.jpg", role: "owner", lastActiveAt: null, addedById: null, joinedAt: "2025-02-14T09:00:00.000Z" },
  { id: "nifemi", name: "Nifemi Olulanke", email: "nifemi@boxando.com", avatarUrl: "/images/signin-image-3.png", role: "admin", lastActiveAt: new Date(NOW - 2 * 3_600_000).toISOString(), addedById: "ifedayo", joinedAt: "2025-06-03T09:00:00.000Z" },
  { id: "ridwan", name: "Ridwan Lawal", email: "ridwan@boxando.com", avatarUrl: "/images/signin-image-10.png", role: "moderator", lastActiveAt: at(1, 17), addedById: "ifedayo", joinedAt: "2025-09-20T09:00:00.000Z" },
  { id: "ayo", name: "Ayo Bakare", email: "ayo@boxando.com", avatarUrl: "/images/signin-image-18.jpg", role: "editor", lastActiveAt: at(3, 12), addedById: "nifemi", joinedAt: "2026-01-12T09:00:00.000Z" },
];

export const inviteStore: Invite[] = [
  { id: "inv-1", name: "Amara Johnson", email: "amara.j@gmail.com", role: "moderator", invitedAt: at(2, 16, 40), invitedById: "nifemi" },
  { id: "inv-2", name: "Support Desk", email: "support@dangcommunity.com", role: "editor", invitedAt: at(5, 11), invitedById: "ifedayo" },
];

/** Everyone who can appear as "Who" in the audit log. */
export function person(id: string | null | undefined) {
  if (id === ME_ID) return { id: ME_ID, name: CURRENT_ADMIN.name, short: "You", role: "Admin", avatarUrl: "/images/signin-image-13.jpg" };
  const a = adminStore.find((x) => x.id === id);
  return a ? { id: a.id, name: a.name, short: a.name.split(" ")[0]!, role: ROLE_LABEL[a.role], avatarUrl: a.avatarUrl } : undefined;
}

export const TIMEZONES = [
  { value: "Africa/Lagos", label: "West Africa Time", offset: "UTC+1", places: "Lagos, Abuja" },
  { value: "Europe/London", label: "Greenwich Mean Time", offset: "UTC+0", places: "London" },
  { value: "America/New_York", label: "Eastern Time", offset: "UTC−5", places: "New York" },
  { value: "America/Chicago", label: "Central Time", offset: "UTC−6", places: "Houston" },
] as const;

export const OPENING_TABS = [
  { value: "hub", label: "Dang Hub", description: "Founder content and the daily check in" },
  { value: "for_you", label: "For you", description: "A picked feed" },
  { value: "following", label: "Following", description: "Only people she follows" },
] as const;

export const generalStore: GeneralSettings = {
  communityName: "DANG Community",
  description: "A private room for Nigerian women",
  supportEmail: "hello@dangcommunity.com",
  timezone: "Africa/Lagos",
  openingTab: "hub",
  welcomeMessage:
    "Welcome to DANG. I am so glad you are here. Take a minute to set up your profile, say hello in the Introductions space, and come to the Sunday check in when you can. Ifedayo",
  tooltips: true,
  guidelines:
    "<h2>Be kind, be specific</h2><p>Disagree with ideas, not people. Do not name or shame anybody who is not here to answer.</p><h2>What stays here</h2><p>Do not screenshot or share anything posted in a private space.</p><h2>Selling</h2><p>Promote your business in the directory and the Side Hustle space only.</p>",
  guidelinesUpdatedAt: on("2026-09-14"),
  guidelinesUpdatedBy: "Ifedayo",
};

export const safetyStore: SafetySettings = {
  resources: [
    { id: "ng", region: "Nigeria", name: "", contact: "", hours: "" },
    { id: "uk", region: "United Kingdom", name: "", contact: "", hours: "" },
    { id: "dang", region: "Inside DANG", name: "DANG moderators", contact: "Private message in the app", hours: "Replies within a few hours", builtIn: true },
  ],
  reasons: [
    { id: "threat", label: "Threats" },
    { id: "harassment", label: "Harassment" },
    { id: "spam", label: "Spam" },
    { id: "impersonation", label: "Impersonation" },
    { id: "privacy", label: "Privacy" },
    { id: "misinformation", label: "Misinformation" },
    { id: "off_topic", label: "Off topic" },
    { id: "other", label: "Something else", pinnedLast: true },
  ],
  sensitivity: "medium",
  alertAdminId: "nifemi",
  alsoAlertOwner: true,
};

export const deletionStore: DeletionRequest[] = [
  { id: "del-1", name: "Blessing Udo", email: "blessing.u@gmail.com", avatarUrl: "/images/signin-image-8.jpg", askedAt: on("2026-10-14"), status: "waiting" },
  { id: "del-2", name: "Grace Obi", email: "grace.obi@yahoo.com", avatarUrl: "/images/signin-image-9.jpg", askedAt: on("2026-10-19"), status: "waiting" },
  { id: "del-3", name: "Rita Eze", email: "rita@ritacatering.ng", avatarUrl: "/images/signin-image-4.png", askedAt: on("2026-10-02"), status: "done", completedAt: on("2026-11-01", 10, 22) },
];

/* ---------------- Audit log ---------------- */

let seq = 900;

export const SECTION_LABEL: Record<AuditSection, string> = { general: "General", safety: "Safety", admins: "Admin users", data: "Data", directory: "Directory" };

/** Which Settings tab an entry belongs to. Safety changes are "settings" entries about flagging, crisis alerts, support lines or report reasons. */
export function sectionFor(area: AuditArea, title: string): AuditSection {
  if (area === "exports" || area === "deletions") return "data";
  if (area === "admins") return "admins";
  if (area === "directory") return "directory";
  return /flagging|crisis|support line|report reason|alerts|unmask/i.test(title) ? "safety" : "general";
}

const entry = (area: AuditArea, icon: AuditIcon, title: string, change: string, whoId: string, iso: string, extra: Partial<AuditEntry> = {}): AuditEntry => ({
  id: `AUD-${(seq += 1)}`,
  area,
  section: sectionFor(area, title),
  icon,
  title,
  change,
  whoId,
  at: iso,
  ...extra,
});

const DESIGNED: AuditEntry[] = [
  entry("exports", "export", "Exported all member data", "CSV · 2,102 members · reason: board report", "ifedayo", ago(95)),
  entry("settings", "settings", "Changed automatic flagging", "Low to Medium", "nifemi", ago(200)),
  entry("admins", "admin", "Invited an admin", "amara.j@gmail.com as Moderator", "nifemi", at(2, 16, 40)),
  entry("deletions", "delete", "Completed a deletion request", "Rita Eze · all data removed · 30 day window elapsed", "ifedayo", on("2026-11-01", 10, 22), {
    danger: true,
    detail: "Profile, posts, replies, messages and business profile deleted. Payment records kept for 6 years. Anonymous posts left up.",
  }),
  entry("admins", "role", "Changed a role", "Ayo Bakare, Moderator to Editor", "ifedayo", on("2026-10-28", 14, 5)),
  entry("settings", "colour", "Changed the primary colour", "#5B52D9 to #6660E0", "nifemi", on("2026-10-21", 9, 30)),
  entry("directory", "merge", "Merged services", "Three makeup services into Bridal makeup", "ridwan", on("2026-10-18", 15, 48)),
  entry("settings", "unmask", "Unmasked an anonymous post", "Confessions · case MOD-1162 · risk to life", "ifedayo", on("2026-10-24", 22, 11), {
    danger: true,
    detail: "Approved on the phone after Nifemi could not reach the member any other way. Two members had replied saying they knew who it was and were worried.",
  }),
  entry("settings", "crisis", "Changed the crisis alert recipient", "Nifemi Olulanke to Ifedayo Agoro", "ifedayo", on("2026-10-22", 8, 40)),
  entry("settings", "phone", "Added a crisis support line", "Nigeria · Mentally Aware Nigeria Initiative", "ifedayo", on("2026-10-22", 8, 36)),
  entry("admins", "admin", "Invited an admin", "ridwan@boxando.com as Moderator", "ifedayo", on("2026-10-14", 12, 2)),
  entry("settings", "edit", "Changed the community name", "Dang Community to DANG Community", "ifedayo", on("2026-10-09", 17, 25)),
  entry("admins", "remove_admin", "Removed an admin", "tunde@boxando.com · access revoked", "ifedayo", on("2026-10-02", 11, 18), { danger: true }),
  entry("exports", "export", "Exported the moderation log", "CSV · 412 actions · Sept 2026", "ifedayo", on("2026-10-01", 9, 0)),
  entry("settings", "unmask", "Unmasked an anonymous post", "Confessions · case SIG-271 · credible risk to a child", "ifedayo", on("2026-08-17", 23, 5), { danger: true }),
];

const FILL: Array<[AuditArea, AuditIcon, string, string]> = [
  ["settings", "settings", "Changed the support email", "help@dang.ng to hello@dangcommunity.com"],
  ["directory", "verify", "Verified a business", "Amara Skins"],
  ["settings", "settings", "Changed the welcome message", "Edited the text"],
  ["directory", "directory", "Archived a business", "Aisha Travel Co"],
  ["settings", "settings", "Turned on the tooltips tour", "Off to On"],
  ["admins", "admin", "Invited an admin", "ayo@boxando.com as Moderator"],
  ["directory", "verify", "Verified a business", "Oyin Studio"],
  ["settings", "settings", "Renamed a report reason", "Abuse to Harassment"],
  ["deletions", "delete", "Completed a deletion request", "A member · all data removed"],
  ["settings", "settings", "Updated the community guidelines", "Selling section"],
  ["exports", "export", "Exported all member data", "JSON · 2,040 members"],
];
// Spread so the Who counts land near the design (Ifedayo 24, Nifemi 19, Ridwan 10).
const WHO = ["nifemi", "ifedayo", "ifedayo", "ridwan", "nifemi", "ifedayo", "nifemi", "ifedayo", "ridwan", "ifedayo", "nifemi"];

const generated = Array.from({ length: 46 }, (_, i) => {
  const [area, icon, title, change] = FILL[i % FILL.length]!;
  return entry(area, icon, title, change, WHO[i % WHO.length]!, at(17 + Math.floor(i * 1.7), 9 + (i % 8), (i * 13) % 60), area === "deletions" ? { danger: true } : {});
});

export const auditStore: AuditEntry[] = [...DESIGNED, ...generated];

/** Every settings, admin, directory and data action writes here. Other features call it too. */
export function recordAudit(e: Omit<AuditEntry, "id" | "at" | "whoId" | "section"> & { whoId?: string }) {
  auditStore.unshift({ id: `AUD-${(seq += 1)}`, at: new Date().toISOString(), whoId: e.whoId ?? ME_ID, section: sectionFor(e.area, e.title), ...e });
}
