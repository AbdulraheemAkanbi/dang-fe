"use client";

import { Award, CalendarDays, CalendarPlus, CircleDollarSign, Flame, Megaphone, Medal, SquarePlus, Trophy, UsersRound, Wifi } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useRewardsOverview } from "../hooks/use-rewards";
import type { Challenge, LeaderEntry, RewardsOverview } from "../types";
import { Podium } from "./podium";
import { ShareTopMembersButton } from "./share-top-members";
import { useRewardsUi } from "./rewards-shell";

const viewAll = "rounded-md bg-surface-page px-3 py-1.5 text-xs font-medium text-ink hover:bg-line";

function Header({ title, href, action }: { title: string; href?: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h2 className="mr-auto text-[15px] font-medium">{title}</h2>
      {action}
      {href && (
        <Link href={href} className={viewAll}>
          View All
        </Link>
      )}
    </div>
  );
}

const AXIS = { fill: "#8b909a", fontSize: 12 } as const;

function EngagementChart({ data, updatedAt }: { data?: RewardsOverview["engagement"]; updatedAt?: string }) {
  return (
    <Card>
      <Header title="Community Engagement" href="/leaderboard/board" />
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <ul className="flex gap-5">
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-brand-500" />Active Participant</li>
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[#ececf1]" />Inactive Participant</li>
          </ul>
          {updatedAt && <p className="text-ink-muted">Last Updated at {new Date(updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>}
        </div>
        {!data ? (
          <Skeleton className="mt-4 h-60" />
        ) : (
          <div className="mt-4 h-60" role="img" aria-label="Active and inactive participants by month">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: -22 }} barCategoryGap="22%">
                <CartesianGrid vertical stroke="#eef0f4" strokeDasharray="3 4" horizontal={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS} />
                <YAxis axisLine={false} tickLine={false} tick={AXIS} domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} />
                <Tooltip cursor={{ fill: "rgb(102 96 224 / 0.06)" }} contentStyle={{ borderRadius: 8, border: "1px solid #e8eaee", fontSize: 12 }} />
                <Bar dataKey="active" name="Active" stackId="a" fill="#6660e0" background={{ fill: "#f6f6f9", radius: 4 }} />
                <Bar dataKey="inactive" name="Inactive" stackId="a" fill="#e472d2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}

const QUICK_ICONS: Record<string, { icon: typeof Trophy; tint: string }> = {
  completion: { icon: Trophy, tint: "bg-danger-soft text-danger" },
  streak: { icon: Flame, tint: "bg-blue-50 text-blue-500" },
  badges: { icon: Award, tint: "bg-blue-50 text-blue-500" },
  bonus: { icon: CircleDollarSign, tint: "bg-danger-soft text-danger" },
};

function QuickStats({ data }: { data?: RewardsOverview["quickStats"] }) {
  return (
    <Card>
      <Header title="Quick Stats" href="/leaderboard/board" />
      <ul className="space-y-3 p-5">
        {!data
          ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16" />)
          : data.map((s) => {
              const { icon: Icon, tint } = QUICK_ICONS[s.id] ?? QUICK_ICONS.completion!;
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-lg bg-surface-page p-3">
                  <span className={cn("flex size-9 items-center justify-center rounded-lg", tint)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="flex-1">
                    <p className="text-xs text-ink-muted">{s.label}</p>
                    <p className="font-medium">{formatNumber(s.value)}</p>
                  </div>
                  <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold text-white", s.change < 0 ? "bg-danger" : "bg-success")}>{s.change >= 0 ? "+" : ""}{s.change}%</span>
                </li>
              );
            })}
      </ul>
    </Card>
  );
}

const ACTIONS = [
  { label: "Create Challenge", icon: CalendarPlus, tint: "bg-blue-50 text-blue-600", drawer: { kind: "challenge" } as const },
  { label: "Add Points Rules", icon: Megaphone, tint: "bg-emerald-50 text-emerald-600", drawer: { kind: "action" } as const },
  { label: "Create Badge", icon: UsersRound, tint: "bg-orange-50 text-orange-500", drawer: { kind: "badge" } as const },
  { label: "Manage Leaderboard", icon: Medal, tint: "bg-red-50 text-red-500", href: "/leaderboard/board" },
];

function QuickActions() {
  const open = useRewardsUi((s) => s.open);
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {ACTIONS.map((a) => {
        const inner = (
          <>
            <span className={cn("flex h-14 items-center justify-center rounded-lg", a.tint)}>
              <a.icon className="size-6" aria-hidden />
            </span>
            <span className="mt-4 block text-sm font-medium">{a.label}</span>
          </>
        );
        const cls = "rounded-card border border-line bg-white p-4 text-center shadow-card hover:border-brand-200";
        return a.href ? (
          <Link key={a.label} href={a.href} className={cls}>
            {inner}
          </Link>
        ) : (
          <button key={a.label} type="button" onClick={() => open(a.drawer!)} className={cls}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

function TopChallenges({ data }: { data?: Challenge[] }) {
  return (
    <Card>
      <Header title="Top Performing Challenges" href="/leaderboard/challenges" />
      <ul className="space-y-4 p-5">
        {!data
          ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)
          : data.length === 0
            ? <li className="py-10 text-center text-sm text-ink-subtle">No challenges running yet.</li>
            : data.map((c) => (
              <li key={c.id} className="flex gap-4 rounded-xl bg-[#fdf3f3] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.coverUrl ?? "/images/good-bye.png"} alt="" className="size-[68px] shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-medium">{c.title}</p>
                    <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-medium capitalize text-success">● {c.status}</span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                    <UsersRound className="size-3" aria-hidden /> {formatNumber(c.participants)} Participants
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <div role="progressbar" aria-label={`${c.title} completion`} aria-valuenow={c.completion} aria-valuemin={0} aria-valuemax={100} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${c.completion}%` }} />
                    </div>
                    <span className="text-xs text-ink-muted">{c.completion}% completion</span>
                  </div>
                </div>
              </li>
            ))}
      </ul>
    </Card>
  );
}

function MiniRow({ entry, you, tone }: { entry: Pick<LeaderEntry, "name" | "avatarUrl" | "plan"> & { rank: number; points: number }; you?: boolean; tone: string }) {
  return (
    <li className={cn("flex items-center gap-3 rounded-xl px-4 py-2.5 text-white", tone)}>
      <Avatar name={entry.name} src={entry.avatarUrl} className="size-9 ring-2 ring-white/60" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate font-medium">{you ? "YOU" : entry.name}</p>
        <p className="text-xs opacity-80">{formatNumber(entry.points)} pts</p>
      </div>
      <span className="text-sm">{you ? `${entry.rank}th` : <Medal className="size-5" aria-label={`Rank ${entry.rank}`} />}</span>
    </li>
  );
}

function TopMembers({ data }: { data?: RewardsOverview }) {
  return (
    <Card className="overflow-hidden">
      <Header title="Top Members this Month" href="/leaderboard/board" action={<ShareTopMembersButton top={data?.topMembers} />} />
      <Podium top={data?.topMembers} className="px-2 pt-4" />
      <div className="p-5">
        <h3 className="text-center text-xl font-medium">Leaderboard</h3>
        {data && (
          <>
            {data.you && (
              <p className="mx-auto mt-2 w-fit rounded-full bg-surface-page px-3 py-1 text-xs text-ink-muted">
                Your Position: {data.you.rank} / {data.you.of}
              </p>
            )}
            <ul className="mt-4 space-y-2">
              {data.you && <MiniRow you entry={{ name: "You", plan: "leader", rank: data.you.rank, points: data.you.points }} tone="bg-[#ea7b5f]" />}
              {data.topMembers.slice(0, 2).map((e, i) => (
                <MiniRow key={e.memberId} entry={e} tone={i === 0 ? "bg-gradient-to-r from-[#c48a1c] to-[#e2b44c]" : "bg-gradient-to-r from-[#5f7f86] to-[#a8b7bb]"} />
              ))}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}

export function RewardsOverviewScreen() {
  const { data } = useRewardsOverview();
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data ? (
          <>
            <StatCard label="Total Points Awarded" value={formatNumber(data.totalPoints.value)} icon={CalendarDays} tone="brand" trend={data.totalPoints.trend} />
            <StatCard label="Active Challenges" value={formatNumber(data.activeChallenges.value)} icon={UsersRound} tone="pink" trend={data.activeChallenges.trend} />
            <StatCard label="Badges Created" value={formatNumber(data.badgesCreated.value)} icon={SquarePlus} tone="success" trend={data.badgesCreated.trend} />
            <StatCard label="Members Engaged" value={formatNumber(data.membersEngaged.value)} icon={Wifi} tone="warning" trend={data.membersEngaged.trend} />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-card" />)
        )}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <EngagementChart data={data?.engagement} updatedAt={data?.updatedAt} />
        <QuickStats data={data?.quickStats} />
      </div>
      <QuickActions />
      <div className="grid gap-6 xl:grid-cols-2">
        <TopChallenges data={data?.topChallenges} />
        <TopMembers data={data} />
      </div>
    </div>
  );
}
