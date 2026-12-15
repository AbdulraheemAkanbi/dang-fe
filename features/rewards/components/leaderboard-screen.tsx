"use client";

import { ArrowDown, ArrowDownUp, ArrowUp, CalendarDays, FileDown, Flame, Minus, MoreVertical } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { PlanBadge, StatusPill } from "@/features/members/components/shared";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useAdjustPoints, useExportLeaderboard, useLeaderboard } from "../hooks/use-rewards";
import type { LeaderEntry, LeaderFilters, LeaderPeriod, LeaderSort } from "../types";
import { Podium } from "./podium";
import { ShareTopMembersButton } from "./share-top-members";

const SORT_LABEL: Record<LeaderSort, string> = { rank: "Rank", points: "Points", streak: "Streak", movement: "Movement" };
const MEDAL = ["🥇", "🥈", "🥉"];
const PERIOD_LABEL: Record<LeaderPeriod, string> = { week: "This week", month: "This month", all: "All time" };
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][((n % 100) - 20) % 10] ?? ["th", "st", "nd", "rd"][n % 100] ?? "th"}`;

export function RankCell({ rank }: { rank: number }) {
  if (rank <= 3) return <span role="img" aria-label={`Rank ${rank}`} className="text-2xl">{MEDAL[rank - 1]}</span>;
  return <span className="rounded-md bg-brand-500 px-2 py-1 text-xs font-medium text-white">{ordinal(rank)}</span>;
}

export function LeaderboardScreen() {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const adjust = useAdjustPoints();
  const [search, setSearch] = useState("");
  const [f, setF] = useState<Omit<LeaderFilters, "search">>({ sort: "rank", period: "month", page: 1, pageSize: 10 });
  const [adjusting, setAdjusting] = useState<LeaderEntry | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const debounced = useDebouncedValue(search);
  const board = useLeaderboard({ ...f, sort: "rank", search: debounced });
  const top = useLeaderboard({ sort: "rank", period: "month", page: 1, pageSize: 3, search: "" });
  const exportCsv = useExportLeaderboard();
  // The API ranks by points; other sorts order the page that came back.
  const rows = useMemo(() => {
    const items = [...(board.data?.items ?? [])];
    if (f.sort === "points") items.sort((a, b) => b.points - a.points);
    if (f.sort === "streak") items.sort((a, b) => b.streakDays - a.streakDays);
    if (f.sort === "movement") items.sort((a, b) => b.movement - a.movement);
    return items;
  }, [board.data, f.sort]);
  const closeAdjust = () => {
    setAdjusting(null);
    setDelta("");
    setReason("");
  };

  const columns: DataTableColumn<LeaderEntry>[] = [
    { id: "pos", header: "Position", headerClassName: "w-24", cell: (e) => <RankCell rank={e.rank} /> },
    {
      id: "member",
      header: "Member",
      cell: (e) => (
        <Link href={`/members/${e.memberId}/rewards`} className="flex items-center gap-3">
          <Avatar name={e.name} src={e.avatarUrl} className="size-10" />
          <span className="leading-tight">
            <span className="block font-medium text-ink hover:underline">{e.name}</span>
            <span className="text-xs text-ink-muted">@{e.username}</span>
          </span>
        </Link>
      ),
    },
    {
      id: "movement",
      header: "Movement",
      cell: (e) => (
        e.movement === 0 ? (
          <span className="inline-flex items-center gap-1 text-ink-subtle" aria-label="No change">
            <Minus className="size-4" />
          </span>
        ) : (
          <span className={cn("inline-flex items-center gap-1", e.movement > 0 ? "text-success" : "text-danger")} aria-label={`${e.movement > 0 ? "Up" : "Down"} ${Math.abs(e.movement)}`}>
            {e.movement > 0 ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />} {Math.abs(e.movement)}
          </span>
        )
      ),
    },
    { id: "plan", header: "Plan", cell: (e) => <PlanBadge plan={e.plan} /> },
    {
      id: "streak",
      header: "Streak",
      cell: (e) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-ink">
          <Flame className="size-4 fill-orange-400 text-orange-500" aria-hidden /> {e.streakDays} days
        </span>
      ),
    },
    {
      id: "badges",
      header: "Badges",
      cell: (e) => (
        <span className="flex gap-1.5">
          {e.badges.map((b, i) => (
            <span key={i} className="flex size-9 items-center justify-center rounded-full bg-amber-50 text-lg">
              {b}
            </span>
          ))}
        </span>
      ),
    },
    { id: "points", header: "Points", cell: (e) => <span className="whitespace-nowrap font-medium text-ink">{formatNumber(e.points)} pts</span> },
    { id: "status", header: "Status", cell: (e) => <StatusPill status={e.status} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-12",
      cell: (e) => (
        <DropdownMenu
          label={`Actions for ${e.name}`}
          triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
          trigger={<MoreVertical className="size-4" />}
          items={[
            { id: "rewards", label: "View rewards", onSelect: () => router.push(`/members/${e.memberId}/rewards`) },
            { id: "adjust", label: "Adjust points", onSelect: () => setAdjusting(e) },
          ]}
        />
      ),
    },
  ];

  const parsed = Number(delta);
  const validDelta = delta.trim() !== "" && Number.isInteger(parsed) && parsed !== 0 && Math.abs(parsed) <= 100_000;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-[15px] font-medium">Top Members this Month</h2>
          <ShareTopMembersButton top={top.data?.items} />
        </div>
        <Podium top={top.data?.items} className="mx-auto max-w-[1000px] pt-4" />
      </Card>
      <Card>
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <h2 className="mr-auto text-lg font-medium">Leader Score</h2>
          <SearchInput aria-label="Search members" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setF((x) => ({ ...x, page: 1 })); }} wrapperClassName="w-full sm:w-80" />
          <DropdownMenu
            label="Sort leaderboard"
            triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
            trigger={
              <>
                <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[f.sort]}
              </>
            }
            items={(Object.keys(SORT_LABEL) as LeaderSort[]).map((s) => ({ id: s, label: SORT_LABEL[s], onSelect: () => setF((x) => ({ ...x, sort: s })) }))}
          />
          <DropdownMenu
            label="Period"
            triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page"
            trigger={
              <>
                <CalendarDays className="size-4" aria-hidden /> {PERIOD_LABEL[f.period]}
              </>
            }
            items={(Object.keys(PERIOD_LABEL) as LeaderPeriod[]).map((p) => ({ id: p, label: PERIOD_LABEL[p], onSelect: () => setF((x) => ({ ...x, period: p, page: 1 })) }))}
          />
          <button
            type="button"
            disabled={exportCsv.isPending}
            onClick={() =>
              exportCsv.mutate(
                { period: f.period, search: debounced },
                { onSuccess: () => push({ tone: "success", title: "Leaderboard exported", description: `${PERIOD_LABEL[f.period]}, up to 5,000 members` }), onError: (e) => push({ tone: "error", title: "Couldn't export", description: errorMessage(e) }) }
              )
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm hover:bg-surface-page disabled:opacity-50"
          >
            <FileDown className="size-4" aria-hidden /> Export
          </button>
        </div>
        <DataTable columns={columns} rows={rows} getRowId={(e) => e.memberId} isLoading={board.isLoading} emptyState="No members match your search." minWidth={960} />
        {board.data && board.data.totalItems > 0 && (
          <div className="border-t border-line px-5 py-4">
            <TableFooter
              page={board.data.page}
              totalPages={board.data.totalPages}
              pageSize={f.pageSize}
              onPageChange={(page) => setF((x) => ({ ...x, page }))}
              onPageSizeChange={(pageSize) => setF((x) => ({ ...x, pageSize, page: 1 }))}
            />
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(adjusting)}
        title={`Adjust points for ${adjusting?.name}`}
        description="Use a negative number to remove points. She sees the change and your reason in her points history."
        confirmLabel="Apply adjustment"
        tone="primary"
        icon={false}
        confirmDisabled={!validDelta || reason.trim().length < 3}
        loading={adjust.isPending}
        onCancel={closeAdjust}
        onConfirm={() =>
          adjusting &&
          adjust.mutate(
            { memberId: adjusting.memberId, delta: parsed, reason },
            {
              onSuccess: () => {
                push({ tone: "success", title: `${parsed > 0 ? "Added" : "Removed"} ${formatNumber(Math.abs(parsed))} pts`, description: adjusting.name });
                closeAdjust();
              },
              onError: (e) => push({ tone: "error", title: "Couldn't adjust the points", description: errorMessage(e) }),
            }
          )
        }
      >
        <label htmlFor="delta" className="mt-4 block text-[13px] font-medium">Points</label>
        <Input id="delta" inputMode="numeric" className="mt-2" placeholder="e.g. 50 or -20" value={delta} onChange={(e) => setDelta(e.target.value)} />
        {delta && !validDelta && <p className="mt-1 text-xs text-danger">Enter a whole number between -100,000 and 100,000 (not 0).</p>}
        <label htmlFor="reason" className="mt-4 block text-[13px] font-medium">Reason</label>
        <Input id="reason" className="mt-2" maxLength={200} placeholder="e.g. Hosted the Sunday check-in" value={reason} onChange={(e) => setReason(e.target.value)} />
        <p className="mt-1 text-xs text-ink-subtle">She sees this. At least 3 characters.</p>
      </ConfirmDialog>
    </div>
  );
}
