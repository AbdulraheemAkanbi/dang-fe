"use client";

import { ArrowDown, ArrowDownUp, ArrowUp, Flame, MoreVertical } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { useToastStore } from "@/stores/toast-store";
import { useAdjustPoints, useLeaderboard } from "../hooks/use-rewards";
import type { LeaderEntry, LeaderFilters, LeaderSort } from "../types";
import { Podium } from "./podium";
import { ShareTopMembersButton } from "./share-top-members";

const SORT_LABEL: Record<LeaderSort, string> = { rank: "Rank", points: "Points", streak: "Streak", movement: "Movement" };
const MEDAL = ["🥇", "🥈", "🥉"];

export function RankCell({ rank }: { rank: number }) {
  if (rank <= 3) return <span role="img" aria-label={`Rank ${rank}`} className="text-2xl">{MEDAL[rank - 1]}</span>;
  return <span className="rounded-md bg-brand-500 px-2 py-1 text-xs font-medium text-white">{rank}th</span>;
}

export function LeaderboardScreen() {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const adjust = useAdjustPoints();
  const [search, setSearch] = useState("");
  const [f, setF] = useState<Omit<LeaderFilters, "search">>({ sort: "rank", page: 1, pageSize: 10 });
  const [adjusting, setAdjusting] = useState<LeaderEntry | null>(null);
  const [delta, setDelta] = useState("");
  const debounced = useDebouncedValue(search);
  const board = useLeaderboard({ ...f, search: debounced });
  const top = useLeaderboard({ sort: "rank", page: 1, pageSize: 3, search: "" });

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
        <span className={cn("inline-flex items-center gap-1", e.movement > 0 ? "text-success" : "text-danger")} aria-label={`${e.movement > 0 ? "Up" : "Down"} ${Math.abs(e.movement)}`}>
          {e.movement > 0 ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />} {Math.abs(e.movement)}
        </span>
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
  const validDelta = delta.trim() !== "" && Number.isInteger(parsed) && parsed !== 0 && Math.abs(parsed) <= 10_000;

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
            items={(Object.keys(SORT_LABEL) as LeaderSort[]).map((s) => ({ id: s, label: SORT_LABEL[s], onSelect: () => setF((x) => ({ ...x, sort: s, page: 1 })) }))}
          />
        </div>
        <DataTable columns={columns} rows={board.data?.items ?? []} getRowId={(e) => e.memberId} isLoading={board.isLoading} emptyState="No members match your search." minWidth={960} />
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
        description="Use a negative number to remove points. Adjustments show in the member's points history."
        confirmLabel="Apply adjustment"
        tone="primary"
        icon={false}
        confirmDisabled={!validDelta}
        loading={adjust.isPending}
        onCancel={() => { setAdjusting(null); setDelta(""); }}
        onConfirm={() =>
          adjusting &&
          adjust.mutate(
            { memberId: adjusting.memberId, delta: parsed },
            {
              onSuccess: () => {
                push({ tone: "success", title: `${parsed > 0 ? "Added" : "Removed"} ${Math.abs(parsed)} pts`, description: adjusting.name });
                setAdjusting(null);
                setDelta("");
              },
            }
          )
        }
      >
        <label htmlFor="delta" className="mt-4 block text-[13px] font-medium">Points</label>
        <Input id="delta" inputMode="numeric" className="mt-2" placeholder="e.g. 50 or -20" value={delta} onChange={(e) => setDelta(e.target.value)} />
        {delta && !validDelta && <p className="mt-1 text-xs text-danger">Enter a whole number between -10,000 and 10,000 (not 0).</p>}
      </ConfirmDialog>
    </div>
  );
}
