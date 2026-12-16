"use client";

import { MoreVertical, Plus } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useBadges, useDeleteBadge, useMilestones, useSetBadgeActive, useUpdateMilestone } from "../hooks/use-rewards";
import type { Badge } from "../types";
import { CRITERIA } from "./badge-drawer";
import { useRewardsUi } from "./rewards-shell";
import { BadgeArt, PointsInput, RARITY, TINT } from "./shared";

const MILESTONE_COLOURS = ["text-amber-500", "text-ink-muted", "text-amber-500", "text-brand-500", "text-pink-accent"];
const ROW_TINT = ["bg-[#fff7f3]", "bg-[#fafafb]", "bg-[#fffaf0]", "bg-[#f7f6ff]", "bg-[#fdf5fb]"];

export function BadgesScreen() {
  const push = useToastStore((s) => s.push);
  const open = useRewardsUi((s) => s.open);
  const { data: badges, isLoading } = useBadges();
  const milestones = useMilestones();
  const update = useUpdateMilestone();
  const setActive = useSetBadgeActive();
  const del = useDeleteBadge();
  const [deleting, setDeleting] = useState<Badge | null>(null);
  const fail = (title: string) => (e: unknown) => push({ tone: "error", title, description: errorMessage(e) });
  const toggle = (b: Badge) =>
    setActive.mutate({ id: b.id, active: !b.active }, { onSuccess: () => push({ tone: "success", title: b.active ? "Badge switched off" : "Badge switched on", description: b.name }), onError: fail("Couldn't change the badge") });

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64 rounded-xl" />)}
        {badges?.map((b) => (
          <article key={b.id} className={cn("relative flex flex-col items-center rounded-xl p-5 text-center", TINT[b.tint].card, !b.active && "opacity-60")}>
            <div className="absolute right-2 top-2">
              <DropdownMenu
                label={`Actions for ${b.name}`}
                triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
                trigger={<MoreVertical className="size-4" />}
                items={[
                  { id: "edit", label: "Edit badge", onSelect: () => open({ kind: "badge", badge: b }) },
                  { id: "toggle", label: b.active ? "Switch off" : "Switch on", onSelect: () => toggle(b) },
                  ...(b.earnedBy === 0 ? [{ id: "delete", label: "Delete", tone: "danger" as const, divider: true, onSelect: () => setDeleting(b) }] : []),
                ]}
              />
            </div>
            <BadgeArt badge={b} />
            <h3 className="mt-4 flex flex-wrap items-center justify-center gap-2 font-medium">
              {b.name}
              <span className={cn("rounded px-1.5 py-0.5 text-[10px] capitalize", RARITY[b.rarity])}>{b.rarity}</span>
            </h3>
            <p className="mt-1 text-xs text-ink-muted">{b.description || (b.threshold ? `${CRITERIA[b.criterion].label}: ${formatNumber(b.threshold)}` : CRITERIA[b.criterion].label)}</p>
            {!b.active && <p className="mt-1 text-[11px] font-medium text-ink-muted">Switched off</p>}
            <p className="mt-4 w-full rounded-lg bg-white px-3 py-2 text-xs text-ink-muted">
              <span className="block font-medium text-brand-500">{formatNumber(b.earnedBy)}</span>
              members earned
            </p>
          </article>
        ))}
      </div>

      <button
        type="button"
        onClick={() => open({ kind: "badge" })}
        className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-white text-center hover:border-brand-200"
      >
        <span className="flex size-10 items-center justify-center rounded-lg bg-surface-page text-ink-muted">
          <Plus className="size-5" aria-hidden />
        </span>
        <span className="font-medium">Create New Badge</span>
        <span className="text-xs text-ink-muted">Design a custom achievement</span>
      </button>

      <Card>
        <h2 className="border-b border-line px-5 py-4 text-[15px] font-medium">Streak Rules and Milestones</h2>
        <div className="p-5">
          {!milestones.data ? (
            <Skeleton className="h-80" />
          ) : (
            <>
              <ol className="flex flex-wrap gap-6" aria-label="Streak milestones">
                {milestones.data.map((m, i) => (
                  <li key={m.id} className="flex flex-col items-center gap-2">
                    <span className="text-2xl" aria-hidden>{m.emoji}</span>
                    <span className="h-12 w-10 rounded-t-full border border-line bg-white" aria-hidden />
                    <span className={cn("text-sm font-medium", MILESTONE_COLOURS[i % MILESTONE_COLOURS.length])}>{m.days}d</span>
                  </li>
                ))}
              </ol>
              <ul className="mt-6 space-y-3">
                {milestones.data.length === 0 && <li className="py-6 text-center text-sm text-ink-subtle">No streak milestones yet.</li>}
                {milestones.data.map((m, i) => (
                  <li key={m.id} className={cn("flex flex-wrap items-center gap-4 rounded-lg border border-line px-4 py-3", ROW_TINT[i % ROW_TINT.length], !m.active && "opacity-60")}>
                    <span className="text-xl" aria-hidden>{m.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{m.name}</p>
                      <p className="text-xs text-ink-muted">
                        {m.days}-day consecutive login streak · {formatNumber(m.reached)} reached
                      </p>
                    </div>
                    <span className="flex items-center gap-2 text-xs text-ink-subtle">
                      +
                      <PointsInput
                        label={`${m.name} reward points`}
                        value={m.points}
                        onCommit={(n) => update.mutate({ id: m.id, points: n }, { onSuccess: () => push({ tone: "success", title: `${m.name}: +${n} pts` }), onError: fail("Couldn't change the reward") })}
                      />
                      reward
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Card>
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete “${deleting?.name}”?`}
        description="Nobody has earned it yet, so it can be removed. This can't be undone."
        confirmLabel="Delete badge"
        loading={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              push({ tone: "success", title: "Badge deleted", description: deleting.name });
              setDeleting(null);
            },
            onError: (e) => {
              setDeleting(null);
              fail("Couldn't delete it")(e);
            },
          })
        }
      />
    </div>
  );
}
