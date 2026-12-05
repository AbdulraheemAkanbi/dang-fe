export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
  /** Super admins can hand reports to other admins; everyone else can only take them. */
  superAdmin: boolean;
}

/** Placeholder until the auth module (spec §4.1) is wired up. */
export const CURRENT_ADMIN: AdminProfile = {
  id: 'admin-1',
  name: 'Admin User',
  email: 'admin@dangcommunity.com',
  role: 'System Administrator',
  superAdmin: true,
};
