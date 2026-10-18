"use client";

import { LiveSessionsTab } from "./live-sessions-tab";
// Same right-hand sidebar as the Feed tab. Export `Sidebar` from feed-tab.tsx (see notes) and
// pass the same props the Feed tab passes it.
import { Sidebar } from "@/features/community/components/detail/feed-tab";

export function LiveSessionsPage({ spaceId }: { spaceId: string }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <LiveSessionsTab spaceId={spaceId} />
      <Sidebar spaceId={spaceId} />
    </div>
  );
}
