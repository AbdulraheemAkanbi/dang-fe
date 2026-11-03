"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useInnerCircleUi, useMeetings } from "../hooks/use-inner-circle";
import { MeetingPost } from "./meeting-card";

export function MeetingsScreen() {
  const [tab, setTab] = useState<"live" | "upcoming">("upcoming");
  const { data, isPending } = useMeetings(tab);
  const openMeeting = useInnerCircleUi((s) => s.setMeetingOpen);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Session status" className="inline-flex rounded-lg border border-line bg-white p-1">
          {(["live", "upcoming"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "h-8 rounded-md px-3 text-[13px] capitalize transition-colors",
                tab === t ? "bg-brand-500 font-medium text-white" : "text-ink-muted hover:text-ink"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <Button variant="dark" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => openMeeting(true)}>
          Create meeting
        </Button>
      </div>

      {isPending ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)
      ) : data?.length === 0 ? (
        <Card className="p-10 text-center text-sm text-ink-muted">
          {tab === "live" ? "No sessions are live right now." : "No upcoming sessions."}{" "}
          <button type="button" onClick={() => openMeeting(true)} className="font-medium text-brand-500 hover:underline">
            Create one
          </button>
        </Card>
      ) : (
        <div className="space-y-4">
          {data?.map((m) => <MeetingPost key={m.id} meeting={m} />)}
        </div>
      )}
    </div>
  );
}
