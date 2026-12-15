import type { ApiSpaceMemberItem } from "@/services/contracts/spaces.contract";
import type { SpaceMember } from "../type";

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
