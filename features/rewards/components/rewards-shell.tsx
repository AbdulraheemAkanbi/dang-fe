"use client";

import { House, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import type { Badge, Challenge, PointAction } from "../types";
import { ActionDrawer } from "./action-drawer";
import { BadgeDrawer } from "./badge-drawer";
import { ChallengeDrawer } from "./challenge-drawer";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/leaderboard", exact: true },
  { label: "Point Configuration", href: "/leaderboard/points" },
  { label: "Challenges", href: "/leaderboard/challenges" },
  { label: "Badges & Streaks", href: "/leaderboard/badges" },
  { label: "Leaderboard", href: "/leaderboard/board" },
];

type Drawer =
  | { kind: "action"; action?: PointAction }
  | { kind: "challenge"; challenge?: Challenge }
  | { kind: "badge"; badge?: Badge }
  | null;

interface RewardsUi {
  drawer: Drawer;
  open: (d: Drawer) => void;
}

/** Page-level state shared by the header, tabs and drawers. */
export const useRewardsUi = create<RewardsUi>((set) => ({
  drawer: null,
  open: (drawer) => set({ drawer }),
}));

const HEADERS: Record<string, { title: string; crumb: string; action?: { label: string; drawer: Drawer } }> = {
  "/leaderboard": { title: "Rewards & Gamification", crumb: "Overview" },
  "/leaderboard/points": { title: "Points Configuration", crumb: "Point Configuration", action: { label: "Add New Action", drawer: { kind: "action" } } },
  "/leaderboard/challenges": { title: "Challenges", crumb: "Challenges", action: { label: "Add New Challenge", drawer: { kind: "challenge" } } },
  "/leaderboard/badges": { title: "Badges & Streaks", crumb: "Badges & Streaks", action: { label: "Add Badge", drawer: { kind: "badge" } } },
  "/leaderboard/board": { title: "Rewards & Gamification", crumb: "Leaderboard" },
};

export function RewardsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { drawer, open } = useRewardsUi();
  const header = HEADERS[pathname] ?? HEADERS["/leaderboard"]!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">{header.title}</h1>
          <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
            <House className="size-3.5" aria-hidden />
            <span aria-hidden>/</span>
            <Link href="/dashboard" className="hover:text-ink">
              Dashboard
            </Link>
            <span aria-hidden>/</span>
            <span className="text-ink" aria-current="page">
              {header.crumb}
            </span>
          </nav>
        </div>
        {header.action ? (
          <Button variant="dark" size="lg" className="h-11 px-5" onClick={() => open(header.action!.drawer)}>
            {header.action.label} <Plus className="size-4" aria-hidden />
          </Button>
        ) : null}
      </div>
      <TabNav items={TABS} ariaLabel="Rewards sections" />
      {children}
      <ActionDrawer open={drawer?.kind === "action"} action={drawer?.kind === "action" ? drawer.action : undefined} onClose={() => open(null)} />
      <ChallengeDrawer open={drawer?.kind === "challenge"} challenge={drawer?.kind === "challenge" ? drawer.challenge : undefined} onClose={() => open(null)} />
      <BadgeDrawer open={drawer?.kind === "badge"} badge={drawer?.kind === "badge" ? drawer.badge : undefined} onClose={() => open(null)} />
    </div>
  );
}
