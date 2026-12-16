"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useLeaderboard } from "../hooks/use-rewards";
import { ShareCard } from "./share-card";

/**
 * Public page behind the shared link: the top 3 in the music-share card format.
 * Mock mode shows the current standings; the backend should serve the snapshot for `period`
 * (and an og:image of this card so the link unfurls on each platform).
 */
export function LeadersShareScreen({ period }: { period: string }) {
  const [year, month] = period.split("-").map(Number);
  const monthName = new Date(Date.UTC(year!, month! - 1, 15)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const top = useLeaderboard({ sort: "rank", period: "month", page: 1, pageSize: 3, search: "" });
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#1b1022] p-4">
      {top.data ? (
        <ShareCard top={top.data.items} month={monthName} year={String(year)} />
      ) : (
        <Skeleton className="h-[470px] w-[400px] rounded-[22px] bg-white/10" />
      )}
    </main>
  );
}
