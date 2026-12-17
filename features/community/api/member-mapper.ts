import type { ApiSpaceMemberItem } from "@/services/contracts/spaces.contract";
import type { SpaceMember } from "../type";
import type { ApiAdminSpaceMember } from "@/services/contracts/admin-spaces.contract";

/**
 * Turns a row of GET /spaces/{id}/members into the UI's SpaceMember.
 * Roles from the API: MEMBER, MODERATOR. The list has no status field,
 * so everyone listed counts as active.
 */
export function toSpaceMember(m: ApiSpaceMemberItem): SpaceMember {
  const profile = m.user?.profile;
  const joinedAt = m.joinedAt ?? new Date(0).toISOString();
  return {
    id: m.id,
    name: profile?.displayName ?? "Unnamed member",
    username: profile?.handle ? `@${profile.handle}` : "",
    avatarUrl: profile?.avatarUrl ?? undefined,
    role: m.role.toUpperCase() === "MODERATOR" ? "moderator" : "member",
    isActive: true,
    joinedAt,
    // The backend sends no "last active" time, so the joined date stands in for it.
    lastActiveAt: joinedAt,
  };
}

/** A row of GET /admin/spaces/{id}/members as the UI's SpaceMember. `id` is the user's id (Remove and role changes take it). */
export function toAdminSpaceMember(m: ApiAdminSpaceMember): SpaceMember {
  const moderator = m.role.toUpperCase() === "MODERATOR";
  return {
    id: m.userId,
    name: m.displayName ?? "Unnamed member",
    username: m.handle ? `@${m.handle}` : "",
    avatarUrl: m.avatarUrl ?? undefined,
    role: moderator ? "moderator" : "member",
    isActive: m.status === "active",
    joinedAt: m.joinedAt ?? new Date(0).toISOString(),
    ...(moderator && m.assignedAt ? { assignedAt: m.assignedAt } : {}),
    // Never seen: left empty so the table can say "Never" instead of showing a made-up date.
    lastActiveAt: m.lastActiveAt ?? "",
  };
}
