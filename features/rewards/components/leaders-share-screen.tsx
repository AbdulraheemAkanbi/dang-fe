"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/services/core/api-error";
import { usePublicLeaders } from "../hooks/use-rewards";
import { ShareCard } from "./share-card";

/**
 * Public page behind the shared link: the top 3 of `period` (YYYY-MM) in the music-share card
 * format, from `GET /public/leaderboard?month=` (no sign-in). Members who only show their
 * profile to followers appear as "First L." without a photo. Link unfurls still need the
 * backend to serve an og:image of this card.
 */
export function LeadersShareScreen({ period }: { period: string }) {
  const [year, month] = period.split("-").map(Number);
  const monthName = new Date(Date.UTC(year!, month! - 1, 15)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const top = usePublicLeaders(period);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#1b1022] p-4">
      {top.isError ? (
        <div className="max-w-[400px] rounded-[22px] bg-white/10 p-8 text-center text-white">
          <p className="font-heading text-xl font-bold">Couldn’t load the leaders for {monthName} {year}</p>
          <p className="mt-2 text-sm text-white/70">{errorMessage(top.error)}</p>
          <button type="button" onClick={() => void top.refetch()} className="mt-5 rounded-full bg-white px-5 py-2 text-sm font-medium text-[#35194a]">
            Try again
          </button>
        </div>
      ) : top.data ? (
        <ShareCard top={top.data.leaders} month={monthName} year={String(year)} />
      ) : (
        <Skeleton className="h-[470px] w-[400px] rounded-[22px] bg-white/10" />
      )}
    </main>
  );
}
