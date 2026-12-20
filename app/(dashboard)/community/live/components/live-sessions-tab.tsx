"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/cn";
import { useEndLiveRoom, useLiveRooms } from "../hooks/use-live";
import type { LiveRoom, LiveTab } from "../type";
import { LiveSessionCard } from "./live-session-card";

const TABS: { id: LiveTab; label: string }[] = [
  { id: "live", label: "Live" },
  { id: "upcoming", label: "Upcoming" },
];

const EMPTY: Record<LiveTab, { title: string; body: string }> = {
  live: {
    title: "No live sessions right now",
    body: "When a live room starts in this space it will show up here.",
  },
  upcoming: {
    title: "No upcoming sessions",
    body: "Use “Create Live Room” to schedule a session for later.",
  },
};

export function LiveSessionsTab({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<LiveTab>("live");
  const [toEnd, setToEnd] = useState<LiveRoom | null>(null);
  const { data, isLoading, isError, refetch } = useLiveRooms(spaceId, tab);
  const end = useEndLiveRoom();

  return (
    <section aria-label="Live sessions" className="space-y-4">
      <div
        role="tablist"
        aria-label="Session type"
        className="inline-flex rounded-lg bg-white p-1"
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "rounded-md px-5 py-1.5 text-sm transition",
              tab === id
                ? "bg-brand-600 font-medium text-white"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-4" aria-busy>
          {[0, 1].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-line bg-white p-8 text-center text-sm">
          <p className="text-ink-muted">Couldn’t load sessions.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 font-medium text-brand-600"
          >
            Try again
          </button>
        </div>
      ) : data && data.length > 0 ? (
        data.map((room) => (
          <LiveSessionCard
            key={room.id}
            room={room}
            onJoin={(r) => router.push(`/live-room/${r.id}?space=${encodeURIComponent(r.spaceId)}`)}
            onEnd={setToEnd}
          />
        ))
      ) : (
        <div className="rounded-xl border border-line bg-white px-6 py-14 text-center">
          <h3 className="text-sm font-semibold text-ink">{EMPTY[tab].title}</h3>
          <p className="mt-1 text-sm text-ink-muted">{EMPTY[tab].body}</p>
        </div>
      )}

      <ConfirmDialog
        open={toEnd !== null}
        tone="danger"
        icon
        loading={end.isPending}
        title={
          toEnd?.status === "live"
            ? "End live session?"
            : "Cancel this session?"
        }
        description={
          toEnd?.status === "live"
            ? "Everyone will be disconnected and the session cannot be continued."
            : "The scheduled session will be removed and interested members won’t be notified."
        }
        confirmLabel={
          toEnd?.status === "live" ? "End Session" : "Cancel Session"
        }
        cancelLabel="Keep"
        onCancel={() => setToEnd(null)}
        onConfirm={() =>
          toEnd && end.mutate(toEnd, { onSettled: () => setToEnd(null) })
        }
      />
    </section>
  );
}
