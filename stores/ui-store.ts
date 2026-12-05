import { create } from 'zustand';

export type ProfilePanel = 'account' | 'inbox' | 'urgent' | 'logout';

interface UiState {
  /** Desktop: icon-only sidebar. */
  sidebarCollapsed: boolean;
  /** Mobile: off-canvas drawer. */
  mobileNavOpen: boolean;
  /** The profile dialog from the topbar avatar, and which panel it shows. */
  profilePanel: ProfilePanel | null;
  openProfile: (panel?: ProfilePanel) => void;
  closeProfile: () => void;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  profilePanel: null,
  openProfile: (panel = 'account') => set({ profilePanel: panel, mobileNavOpen: false }),
  closeProfile: () => set({ profilePanel: null }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
}));
