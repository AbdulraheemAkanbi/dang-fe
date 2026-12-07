import type { ApiSpaceMember } from "@/services/contracts/spaces.contract";
import type { SpaceMember } from "../type";

/**
 * Turns a backend membership into the UI's SpaceMember.
 * ADMIN and MODERATOR show under "Moderators", everything else under "Members".
 * Only ADMIN, MEMBER and APPROVED have been seen in real responses so far.
 */
export function toSpaceMember(m: ApiSpaceMember): SpaceMember {
  const profile = m.user?.profile;
  const joinedAt = m.joinedAt ?? new Date(0).toISOString();
  const role = m.role.toUpperCase();
  return {
    id: m.id,
    name: profile?.displayName ?? "Unnamed member",
    username: profile?.handle ? `@${profile.handle}` : "",
    avatarUrl: profile?.avatarUrl ?? undefined,
    role: role === "ADMIN" || role === "MODERATOR" ? "moderator" : "member",
    isActive: m.status.toUpperCase() === "APPROVED",
    joinedAt,
    // The backend sends no "last active" time, so the joined date stands in for it.
    lastActiveAt: joinedAt,
  };
}
