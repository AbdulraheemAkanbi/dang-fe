"use client";

import { CalendarDays, CircleUserRound, CreditCard, MessageCircle, MoreVertical, Phone, SquarePlus, UsersRound, Wifi } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table-footer";
import { Avatar } from "@/components/ui/avatar";
import { formatCompactMoney, formatNumber, formatRelativeLong } from "@/lib/format";
import { PLANS } from "../data/mock";
import { useMemberList, useMembersOverview } from "../hooks/use-members";
import type { Member, MemberFilters, PlanId } from "../types";
import { rangeBounds, useMembersUi } from "./members-shell";
import { monthYear, PlanBadge } from "./shared";

const viewAll = "rounded-md bg-surface-page px-3 py-1.5 text-sm font-medium text-ink hover:bg-line";

function Header({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h2 className="text-lg font-medium">{title}</h2>
      <Link href={href} className={viewAll}>
        View All
      </Link>
    </div>
  );
}

const AXIS = { fill: "#8b909a", fontSize: 13 } as const;

function GrowthCard({ data, updatedAt }: { data: { label: string; value: number }[] | undefined; updatedAt: string | undefined }) {
  return (
    <Card>
      <Header title="Member Growth" href="/members/all" />
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <ul className="flex gap-6">
            <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-brand-500" />High</li>
            <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[#ececf1]" />Low</li>
          </ul>
          {updatedAt && (
            <p className="text-ink-muted">
              Last Updated at {new Date(updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(" ", "")}
            </p>
          )}
        </div>
        {!data ? (
          <Skeleton className="mt-5 h-[300px]" />
        ) : (
          <div className="mt-5 h-[300px]" role="img" aria-label="Monthly member growth score">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: -18 }} barCategoryGap="22%">
                <CartesianGrid vertical stroke="#e5e7eb" strokeDasharray="3 4" horizontal={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS} tickMargin={10} />
                <YAxis axisLine={false} tickLine={false} tick={AXIS} domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} />
                <Tooltip cursor={false} formatter={(v) => [`${v}`, "Growth score"]} contentStyle={{ borderRadius: 8, border: "1px solid #e8eaee", fontSize: 12 }} />
                <Bar dataKey="value" fill="#6660e0" radius={[6, 6, 0, 0]} background={{ fill: "#f4f4f7", radius: 6 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}

const PLAN_COLOURS: Record<PlanId, string> = { free: "#b9471f", boss: "#7aa37f", baby: "#d6a54c", leader: "#9c6d86" };

function DistributionCard({ data }: { data: { plan: PlanId; count: number }[] | undefined }) {
  const total = data?.reduce((s, d) => s + d.count, 0) ?? 0;
  return (
    <Card>
      <Header title="Membership Distribution" href="/members/all" />
      <div className="p-5">
        {!data ? (
          <Skeleton className="h-[380px]" />
        ) : (
          <>
            <div className="relative mx-auto h-56 w-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} dataKey="count" nameKey="plan" innerRadius="68%" outerRadius="100%" startAngle={90} endAngle={-270} paddingAngle={1} stroke="none">
                    {data.map((d) => (
                      <Cell key={d.plan} fill={PLAN_COLOURS[d.plan]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, _n, item) => [formatNumber(Number(v)), PLANS[(item.payload as { plan: PlanId }).plan].name]} />
                </PieChart>
              </ResponsiveContainer>
              <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm text-ink-muted">Total</span>
                <span className="text-2xl font-medium">{formatNumber(total)}</span>
              </p>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-3">
              {data.map((d) => (
                <div key={d.plan} className="flex items-start justify-between rounded-lg bg-surface-page px-4 py-3">
                  <div>
                    <dt className="text-sm text-ink-muted">{PLANS[d.plan].name}</dt>
                    <dd className="mt-1 text-lg font-semibold">{total ? Math.round((d.count / total) * 100) : 0}%</dd>
                  </div>
                  <span aria-hidden className="mt-2 size-2.5 rounded-full" style={{ background: PLAN_COLOURS[d.plan] }} />
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </Card>
  );
}

function RecentMembers() {
  const router = useRouter();
  const [f, setF] = useState<Omit<MemberFilters, "search">>({ status: "all", sort: "newest", attention: "", page: 1, pageSize: 10 });
  const query = useMemberList({ ...f, search: "" });

  const columns: DataTableColumn<Member>[] = [
    {
      id: "member",
      header: "Member",
      cell: (m) => (
        <Link href={`/members/${m.id}`} className="flex items-center gap-3">
          <Avatar name={m.name} src={m.avatarUrl} className="size-12" />
          <span className="leading-tight">
            <span className="block text-[15px] font-medium text-ink">{m.name}</span>
            <span className="mt-1 block text-sm text-ink-muted">@{m.username}</span>
          </span>
        </Link>
      ),
    },
    { id: "last", header: "Last Active", cell: (m) => <span className="text-[15px] text-ink">{formatRelativeLong(m.lastActiveAt)}</span> },
    { id: "joined", header: "Joined", cell: (m) => <span className="text-[15px] text-ink">{monthYear(m.joinedAt, true)}</span> },
    { id: "plan", header: "Plan", cell: (m) => <PlanBadge plan={m.plan} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-12",
      cell: (m) => (
        <DropdownMenu
          label={`Actions for ${m.name}`}
          triggerClassName="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
          trigger={<MoreVertical className="size-4" />}
          items={[
            { id: "view", label: "View profile", onSelect: () => router.push(`/members/${m.id}`) },
            { id: "membership", label: "Membership", onSelect: () => router.push(`/members/${m.id}/membership`) },
          ]}
        />
      ),
    },
  ];

  return (
    <Card>
      <Header title="Recent Members" href="/members/all" />
      <DataTable columns={columns} rows={query.data?.items ?? []} getRowId={(m) => m.id} isLoading={query.isLoading} minWidth={540} />
      {query.data && (
        <div className="border-t border-line px-5 py-4">
          <TableFooter
            page={query.data.page}
            totalPages={query.data.totalPages}
            pageSize={f.pageSize}
            onPageChange={(page) => setF((x) => ({ ...x, page }))}
            onPageSizeChange={(pageSize) => setF((x) => ({ ...x, pageSize, page: 1 }))}
          />
        </div>
      )}
    </Card>
  );
}

function NeedsAttention({ data }: { data: { failedPayments: number; incompleteProfiles: number; flagged: number; cancelled: number } | undefined }) {
  const items = data
    ? [
        { key: "failed-payments", count: data.failedPayments, title: "Failed Payments", hint: "Members with overdue payments", icon: CreditCard, tint: "bg-[#3cb371]" },
        { key: "incomplete-profiles", count: data.incompleteProfiles, title: "Incomplete Profiles", hint: "Members missing key profile details", icon: MessageCircle, tint: "bg-[#4cc2f1]" },
        { key: "flagged", count: data.flagged, title: "Accounts Flagged", hint: "Members reported or warned", icon: Phone, tint: "bg-[#4cbf5b]" },
        { key: "cancelled", count: data.cancelled, title: "Cancelled Subscription", hint: "Members who cancelled this period", icon: CircleUserRound, tint: "bg-[#b257c9]" },
      ]
    : null;
  return (
    <Card>
      <Header title="Needs Attention" href="/members/all" />
      <ul className="space-y-1 p-5">
        {!items
          ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="my-3 h-12" />)
          : items.map(({ key, count, title, hint, icon: Icon, tint }, i) => (
              <li key={key} className="relative">
                {i < items.length - 1 && <span aria-hidden className="absolute left-[21px] top-12 h-[calc(100%-34px)] border-l border-dashed border-line" />}
                <Link href={`/members/all?attention=${key}`} className="flex gap-4 rounded-lg p-2 hover:bg-surface-page">
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-full text-white ${tint}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[15px] text-ink">
                      {count} {title}
                    </span>
                    <span className="block text-sm text-ink-muted">{hint}</span>
                  </span>
                </Link>
              </li>
            ))}
      </ul>
    </Card>
  );
}

export function MembersOverviewScreen() {
  const range = useMembersUi((s) => s.range);
  const bounds = useMemo(() => rangeBounds(range), [range]);
  const { data } = useMembersOverview(bounds);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:gap-6">
        {data ? (
          <>
            <StatCard label="Total Members" value={formatNumber(data.totalMembers.value)} icon={CalendarDays} tone="brand" trend={data.totalMembers.trend} />
            <StatCard label="Active Members" value={formatNumber(data.activeMembers.value)} icon={UsersRound} tone="pink" trend={data.activeMembers.trend} />
            <StatCard label="Membership Revenue" value={formatCompactMoney(data.revenue.value, "NGN")} icon={SquarePlus} tone="success" trend={data.revenue.trend} />
            <StatCard label="Subscription expiring soon" value={formatNumber(data.expiringSoon.value)} icon={Wifi} tone="warning" trend={data.expiringSoon.trend} />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-card" />)
        )}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <GrowthCard data={data?.growth} updatedAt={data?.updatedAt} />
        <DistributionCard data={data?.distribution} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <RecentMembers />
        <NeedsAttention data={data?.attention} />
      </div>
    </div>
  );
}
