export interface AdminProfile {
  id: string;
  name: string;
  role: string;
  avatarUrl?: string;
}

/** Placeholder until the auth module (spec §4.1) is wired up. */
export const CURRENT_ADMIN: AdminProfile = {
  id: 'admin-1',
  name: 'Admin User',
  role: 'System Administrator',
};
