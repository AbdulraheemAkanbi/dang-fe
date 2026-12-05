"use client";

import type { ReactNode } from "react";
import { TabNav } from "@/components/ui/tab-nav";
import { useModerationStats } from "../hooks/use-moderation";

export function ModerationShell({ children }: { children: ReactNode }) {
  const { data } = useModerationStats();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-[30px] font-medium">Moderation and safety</h1>
        <p className="mt-1 text-sm text-ink-muted">Reports members raise, posts the system flags, anonymous posts waiting on you, and a record of every action taken.</p>
      </div>
      <TabNav
        ariaLabel="Moderation sections"
        items={[
          { label: "Reports", href: "/community/moderation", exact: true, count: data?.reportsBadge },
          { label: "Crisis signals", href: "/community/moderation/crisis", count: data?.crisisBadge },
          { label: "Anonymous", href: "/community/moderation/anonymous", count: data?.anonBadge || undefined },
          { label: "Action log", href: "/community/moderation/log" },
        ]}
      />
      {children}
    </div>
  );
}
