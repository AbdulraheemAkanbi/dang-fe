"use client";

import { ArrowDownUp, Check } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table-footer";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/services/core/api-error";
import { useMemberHistory, useMemberRewards, useMilestones } from "../hooks/use-rewards";
import type { HistorySource, MemberRewards, PointsHistoryItem } from "../types";
import { BadgeArt, TINT } from "./shared";

/** Used until the streak milestones load (or if none are set). */
const DEFAULT_STEPS = [7, 14, 30, 60, 90];
const SOURCE_LABEL: Record<HistorySource, string> = {
  action: "Points Rule",
  challenge: "Challenge",
  badge: "Badge",
  streak: "Streak",
  adjustment: "Adjustment",
  reversal: "Reversal",
  daily_tasks: "Today's three",
  purchase: "Purchase",
};
const BAR_COLOURS = ["#3d5bdc", "#e0b23a", "#5ab8f0", "#7ee34a"];

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <h2 className="mr-auto text-[15px] font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

function StreakProgress({ streak }: { streak: number }) {
  const milestones = useMilestones().data?.filter((m) => m.active).map((m) => m.days);
  const STEPS = milestones?.length ? milestones.slice(0, 6) : DEFAULT_STEPS;
  const current = STEPS.findIndex((s) => streak < s);
  const next = current === -1 ? null : STEPS[current]!;
  return (
    <Section title="Streak Progress">
      <div className="p-5">
        <ol className="flex items-center" aria-label="Streak milestones">
          {STEPS.map((s, i) => {
            const done = streak >= s;
            const active = i === current;
            return (
              <li key={s} className="flex flex-1 items-center last:flex-none">
                <span className="flex flex-col items-center gap-2">
                  <span
                    className={cn(
                      "flex size-14 items-center justify-center rounded-full text-lg font-medium",
                      done ? "bg-success-soft text-success" : active ? "bg-brand-100 text-brand-700 ring-4 ring-brand-500" : "bg-brand-50 text-ink"
                    )}
                  >
                    {done ? <Check className="size-5" aria-label={`${s} days reached`} /> : s}
                  </span>
                  <span className="text-sm text-ink-muted">days</span>
                </span>
                {i < STEPS.length - 1 && <span aria-hidden className={cn("mx-1 mb-7 h-0.5 flex-1", done ? "bg-success" : "bg-brand-100")} />}
              </li>
            );
          })}
        </ol>
        <div className="mt-6 flex items-center gap-4 rounded-xl bg-brand-50 p-4">
          <span className="flex size-12 items-center justify-center rounded-lg bg-white text-2xl" aria-hidden>🔥</span>
          <p className="text-sm">
            <span className="block font-semibold uppercase tracking-wide text-brand-500">On a {streak} day streak!</span>
            <span className="text-ink-muted">{next ? `${next - streak} more day${next - streak === 1 ? "" : "s"} to the ${next}-day milestone` : "Every milestone reached"}</span>
          </p>
        </div>
      </div>
    </Section>
  );
}

function History({ memberId }: { memberId: string }) {
  const [q, setQ] = useState("");
  const search = useDebouncedValue(q);
  const [source, setSource] = useState<HistorySource | undefined>();
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50>(10);
  const { data, isLoading, isError, error } = useMemberHistory(memberId, { page, pageSize, search, source });
  // The API returns newest first; Oldest reverses the page.
  const rows = sort === "newest" ? (data?.items ?? []) : [...(data?.items ?? [])].reverse();
  const columns: DataTableColumn<PointsHistoryItem>[] = [
    { id: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap text-ink">{new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span> },
    { id: "activity", header: "Activity", cell: (r) => <span className="text-ink">{r.activity}</span> },
    { id: "context", header: "Challenge / context", cell: (r) => r.context },
    { id: "balance", header: "Balance", cell: (r) => (r.balance === null ? "—" : formatNumber(r.balance)) },
    { id: "source", header: "Source", cell: (r) => SOURCE_LABEL[r.source] },
    {
      id: "points",
      header: "Points",
      cell: (r) => (
        <span className={cn("whitespace-nowrap font-medium", r.points < 0 ? "text-danger" : "text-success")}>
          {r.points > 0 ? "+" : ""}
          {formatNumber(r.points)} pts
        </span>
      ),
    },
  ];
  return (
    <Section
      title="Points History"
      action={
        <>
          <SearchInput aria-label="Search points history" placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} wrapperClassName="w-full sm:w-64" />
          <DropdownMenu
            label="Filter by source"
            triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
            trigger={<>{source ? SOURCE_LABEL[source] : "All sources"}</>}
            items={[
              { id: "all", label: "All sources", onSelect: () => (setSource(undefined), setPage(1)) },
              ...(Object.keys(SOURCE_LABEL) as HistorySource[]).map((k, i) => ({ id: k, label: SOURCE_LABEL[k], divider: i === 0, onSelect: () => (setSource(k), setPage(1)) })),
            ]}
          />
          <DropdownMenu
            label="Sort history"
            triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
            trigger={
              <>
                <ArrowDownUp className="size-4" aria-hidden /> Sort By : {sort === "newest" ? "Newest" : "Oldest"}
              </>
            }
            items={[
              { id: "newest", label: "Newest", onSelect: () => setSort("newest") },
              { id: "oldest", label: "Oldest", onSelect: () => setSort("oldest") },
            ]}
          />
        </>
      }
    >
      <DataTable columns={columns} rows={rows} getRowId={(r) => r.id} isLoading={isLoading} emptyState={isError ? errorMessage(error) : "No points activity yet."} />
      {data && data.totalItems > 0 && (
        <div className="border-t border-line px-5 py-4">
          <TableFooter page={data.page} totalPages={data.totalPages} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
        </div>
      )}
    </Section>
  );
}

function Body({ r, memberId }: { r: MemberRewards; memberId: string }) {
  const stats = [
    { label: "Leaderboard Rank", value: r.rank ? `#${r.rank}` : "—", emoji: "👑" },
    { label: "Total Points", value: formatNumber(r.totalPoints), emoji: "🪙" },
    { label: "Current Streak", value: `${r.currentStreak} days`, emoji: "🔥" },
    { label: "Challenges Completed", value: formatNumber(r.challengesCompleted), emoji: "🏆" },
  ];
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Rewards Summary">
          <dl className="grid grid-cols-2 gap-4 p-5">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse items-center rounded-xl border border-line p-4 text-center">
                <dt className="text-sm text-ink-muted">{s.label}</dt>
                <dd className="text-2xl font-medium">
                  <span aria-hidden className="mb-2 flex size-9 items-center justify-center rounded-lg bg-brand-50 text-base mx-auto">{s.emoji}</span>
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </Section>
        <StreakProgress streak={r.currentStreak} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Badges Earned">
          <div className="grid grid-cols-2 gap-4 p-5">
            {r.badges.length === 0 && <p className="col-span-2 py-10 text-center text-sm text-ink-subtle">No badges earned yet.</p>}
            {r.badges.map((b) => (
              <div key={b.id} className={cn("flex flex-col items-center rounded-xl p-5 text-center", TINT[b.tint].card)}>
                <BadgeArt badge={b} />
                <p className="mt-3 font-medium">{b.name}</p>
                <p className="text-xs text-ink-muted">{formatNumber(b.points)} pts</p>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Challenge Participation">
          <ul className="space-y-6 p-5">
            {r.participation.length === 0 && <li className="py-10 text-center text-sm text-ink-subtle">Hasn’t joined a challenge yet.</li>}
            {r.participation.map((c, i) => (
              <li key={c.id} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.coverUrl ?? "/images/good-bye.png"} alt="" className="size-10 rounded-md object-cover" />
                <div className="w-36 shrink-0">
                  <p className="truncate text-sm font-medium">{c.title}</p>
                  <p className="text-xs text-ink-muted">{formatNumber(c.members)} members</p>
                </div>
                <div role="progressbar" aria-label={`${c.title} progress`} aria-valuenow={c.progress} aria-valuemin={0} aria-valuemax={100} className="h-6 flex-1 overflow-hidden rounded-full bg-surface-page">
                  <div className="h-full rounded-full" style={{ width: `${c.progress}%`, background: BAR_COLOURS[i % BAR_COLOURS.length] }} />
                </div>
                <span className="w-9 text-right text-xs text-ink-muted">{c.progress}%</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <History memberId={memberId} />
    </div>
  );
}

export function MemberRewardsTab({ memberId }: { memberId: string }) {
  const { data, isError, error } = useMemberRewards(memberId);
  if (isError) return <Card className="p-10 text-center text-sm text-ink-muted">{errorMessage(error)}</Card>;
  if (!data) return <Skeleton className="h-96 rounded-card" />;
  return <Body r={data} memberId={memberId} />;
}
