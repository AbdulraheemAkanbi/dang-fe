"use client";

import { CalendarClock, Radio } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { countdown, timeOf, useNow, useStartingSoon } from "../hooks/use-starting-soon";

const MIN = 60_000;

/** Dashboard card: everything live now or starting in the next two hours. Hidden when there is nothing. */
export function StartingSoonCard() {
  const { data } = useStartingSoon(120);
  const now = useNow();
  const items = (data ?? []).filter((i) => !i.endsAt || new Date(i.endsAt).getTime() > now);
  if (!items.length) return null;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[15px] font-medium">Starting soon</h2>
          <p className="text-xs text-ink-subtle">Events and live rooms in the next two hours. You get a reminder 30 minutes before each one.</p>
        </div>
        <Link href="/events/calendar" className="shrink-0 text-sm font-medium text-brand-500 hover:underline">
          Calendar
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {items.map((i) => {
          const started = new Date(i.startsAt).getTime() <= now;
          const soon = new Date(i.startsAt).getTime() - now <= 30 * MIN;
          const Icon = i.kind === "live" ? Radio : CalendarClock;
          return (
            <li key={i.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", started ? "bg-danger-soft text-danger" : "bg-brand-50 text-brand-500")}>
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{i.title}</p>
                <p className="truncate text-xs text-ink-subtle">
                  {timeOf(i.startsAt)}
                  {i.endsAt && ` – ${timeOf(i.endsAt)}`} · {i.where} · {i.people.toLocaleString("en-NG")} {i.kind === "live" && !started ? "interested" : "registered"}
                </p>
              </div>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", started ? "bg-danger-soft text-danger" : soon ? "bg-warning-soft text-[#9a6b12]" : "bg-surface-page text-ink-muted")}>
                {started ? "Live now" : countdown(i, now)}
              </span>
              <Link
                href={i.href}
                className={cn(
                  "inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium",
                  started || soon ? "bg-brand-500 text-white hover:bg-brand-700" : "border border-line text-ink hover:bg-surface-page"
                )}
              >
                {i.action}
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
