"use client";

import { BookOpenCheck, CalendarCheck, Image as ImageIcon, MessageSquareText, MessagesSquare, TrendingUp, UserPlus, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatMoney, formatRelativeLong } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { PLANS } from "../data/mock";
import { useMember } from "../hooks/use-members";
import type { ActivityKind, MemberActivity, MemberDetail, MembershipRecord, MemberSpace } from "../types";
import { useMemberDialog } from "./member-header";
import { dayMonthYear, monthYear, PlanBadge } from "./shared";

export function SectionCard({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

export const smallAction = "rounded-md border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-page";

/** Loads the member (already cached by the header) and renders `children` once ready. */
export function WithMember({ id, children }: { id: string; children: (m: MemberDetail) => ReactNode }) {
  const { data } = useMember(id);
  if (!data) return <Skeleton className="h-96 rounded-card" />;
  return <>{children(data)}</>;
}

const KIND: Record<ActivityKind, { icon: LucideIcon; tint: string }> = {
  post: { icon: MessageSquareText, tint: "bg-blue-600" },
  comment: { icon: MessagesSquare, tint: "bg-violet-600" },
  event: { icon: CalendarCheck, tint: "bg-orange-400" },
  space: { icon: UsersRound, tint: "bg-emerald-500" },
  lesson: { icon: BookOpenCheck, tint: "bg-violet-600" },
  photos: { icon: ImageIcon, tint: "bg-emerald-500" },
  rsvp: { icon: CalendarCheck, tint: "bg-pink-600" },
  joined: { icon: UserPlus, tint: "bg-blue-500" },
};

function ActivityRow({ a, last }: { a: MemberActivity; last: boolean }) {
  const { icon: Icon, tint } = KIND[a.kind];
  return (
    <li className="relative flex gap-4 py-3">
      {!last && <span aria-hidden className="absolute left-4 top-12 h-[calc(100%-36px)] border-l border-dashed border-line" />}
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-white", tint)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">{a.title}</p>
        <p className="mt-0.5 text-xs text-ink-muted">{a.detail}</p>
        {a.photos && (
          <div className="mt-3 flex gap-3">
            {a.photos.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className="size-20 rounded-lg object-cover" />
            ))}
          </div>
        )}
      </div>
      <time dateTime={a.at} className="shrink-0 text-xs text-ink-muted">
        {formatRelativeLong(a.at)}
      </time>
    </li>
  );
}

export function EngagementHealth({ m }: { m: MemberDetail }) {
  const bars = [
    { label: "Engagement", value: m.engagement, bar: "bg-danger", text: "text-danger" },
    { label: "Content", value: m.content, bar: "bg-violet-500", text: "text-violet-500" },
    { label: "Community", value: m.community, bar: "bg-blue-500", text: "text-blue-500" },
  ];
  return (
    <SectionCard title="Engagement Health">
      <ul className="space-y-5 p-5">
        {bars.map((b) => (
          <li key={b.label}>
            <p className="flex justify-between text-xs">
              <span className="text-ink">{b.label}</span>
              <span className={b.text}>{b.value}%</span>
            </p>
            <div role="progressbar" aria-label={b.label} aria-valuenow={b.value} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
              <div className={cn("h-full rounded-full", b.bar)} style={{ width: `${b.value}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

function downloadJson(m: MemberDetail) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(m, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${m.memberId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function monthsBetween(iso: string): string {
  const months = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / (30 * 86_400_000)));
  return `${months} month${months > 1 ? "s" : ""}`;
}

export function ProfileTab({ m }: { m: MemberDetail }) {
  const setDialog = useMemberDialog((s) => s.set);
  const push = useToastStore((s) => s.push);
  const plan = PLANS[m.plan];
  const actions = [
    { label: "Send Direct Message", tone: "bg-brand-50 text-brand-500", onClick: () => setDialog("message") },
    {
      label: "Export Member Data",
      tone: "bg-blue-50 text-blue-600",
      onClick: () => {
        downloadJson(m);
        push({ tone: "success", title: "Member data exported" });
      },
    },
    { label: "Send Warning", tone: "bg-orange-50 text-orange-500", onClick: () => setDialog("warn") },
    {
      label: m.status === "suspended" ? "Reactivate Account" : "Suspend Account",
      tone: m.status === "suspended" ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
      onClick: () => setDialog("suspend"),
    },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
      <Card className="p-5">
        <div className="flex items-center gap-3">
          <Avatar name={m.name} src={m.avatarUrl} className="size-12" />
          <div>
            <PlanBadge plan={m.plan} upper />
            <p className="mt-1 text-lg font-medium">{m.name}</p>
            <p className="text-sm text-ink-muted">Last visited : {formatRelativeLong(m.lastActiveAt)}</p>
          </div>
        </div>
        <h3 className="mt-6 font-medium">Account Details</h3>
        <dl className="mt-3 space-y-3 text-sm">
          {[
            ["Member ID", m.memberId],
            ["Joined", monthYear(m.joinedAt)],
            ["Last active", formatRelativeLong(m.lastActiveAt)],
            ["Connections", `${m.connections} People`],
            ["Communities", `${m.communities} active`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-6 font-medium">Address Information</h3>
        <p className="mt-2 text-sm text-ink-muted">{m.location}</p>
      </Card>

      <div className="space-y-5">
        <SectionCard title="Quick Actions">
          <div className="grid grid-cols-2 gap-3 p-5">
            {actions.map((a) => (
              <button key={a.label} type="button" onClick={a.onClick} className={cn("h-10 rounded-full px-3 text-xs font-medium hover:brightness-95", a.tone)}>
                {a.label}
              </button>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Recent Activity" action={<Link href={`/members/${m.id}/activity`} className={smallAction}>View All</Link>}>
          <ol className="px-5 py-2">
            {m.activity.slice(0, 4).map((a, i) => (
              <ActivityRow key={a.id} a={a} last={i === 3} />
            ))}
          </ol>
        </SectionCard>
      </div>

      <div className="space-y-5">
        <SectionCard title="Membership" action={<button type="button" onClick={() => setDialog("plan")} className={smallAction}>Change Membership</button>}>
          <div className="p-5">
            <div className="rounded-xl border border-line p-4">
              <p className="text-xs text-ink-muted">Plan</p>
              <p className="mt-1 text-xl font-medium uppercase">{plan.name}</p>
              <p className="mt-3 inline-flex items-center gap-1 rounded-md bg-surface-page px-2 py-1 text-xs text-success">
                <TrendingUp className="size-3" aria-hidden /> {m.engagement}% engagement this month
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-xs text-ink-muted">Billing</dt>
                  <dd>{plan.price ? (plan.interval === "year" ? "Yearly" : "Monthly") : "Free"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Next Renewal</dt>
                  <dd>{plan.price ? dayMonthYear(m.currentPeriod.end) : "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Started</dt>
                  <dd>{dayMonthYear(m.startedAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Member for</dt>
                  <dd>{monthsBetween(m.joinedAt)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </SectionCard>
        <EngagementHealth m={m} />
      </div>
    </div>
  );
}

const HISTORY_STATUS: Record<MembershipRecord["status"], { label: string; tone: "success" | "neutral" | "danger" }> = {
  current: { label: "Current", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export function MembershipTab({ m }: { m: MemberDetail }) {
  const setDialog = useMemberDialog((s) => s.set);
  const plan = PLANS[m.plan];
  const columns: DataTableColumn<MembershipRecord>[] = [
    { id: "plan", header: "Plan", cell: (r) => <span className="text-ink">{r.plan}</span> },
    { id: "desc", header: "Description", cell: (r) => r.description },
    { id: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap">{dayMonthYear(r.period)}</span> },
    { id: "status", header: "Status", cell: (r) => <Badge tone={HISTORY_STATUS[r.status].tone}>{HISTORY_STATUS[r.status].label}</Badge> },
  ];
  return (
    <div className="space-y-5">
      <SectionCard title="Current Membership" action={<button type="button" onClick={() => setDialog("plan")} className={smallAction}>Change Membership</button>}>
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-2xl">
                {plan.name}
                <Badge tone={m.status === "active" ? "success" : "neutral"} className="capitalize">{m.status}</Badge>
              </p>
              <p className="mt-1 text-sm text-ink-muted">{plan.description}</p>
            </div>
            <p className="text-right">
              <span className="text-2xl font-medium">{plan.price ? formatMoney(plan.price, "NGN") : "Free"}</span>
              {plan.price > 0 && <span className="text-sm text-ink-muted">/{plan.interval === "year" ? "yr" : "mo"}</span>}
              {plan.interval === "year" && plan.price > 0 && (
                <span className="block text-xs text-ink-muted">{formatMoney(Math.round(plan.price / 12), "NGN")}/mo · Billed annually</span>
              )}
            </p>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3 lg:max-w-3xl">
            {[
              ["Started", dayMonthYear(m.startedAt)],
              ["Current Period", `${dayMonthYear(m.currentPeriod.start)} – ${dayMonthYear(m.currentPeriod.end)}`],
              ["Renews", plan.price ? dayMonthYear(m.currentPeriod.end) : "—"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-brand-50/60 px-4 py-3">
                <dt className="text-xs text-ink-muted">{k}</dt>
                <dd className="mt-1 text-sm">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </SectionCard>
      <SectionCard title="Membership history">
        <DataTable columns={columns} rows={m.membershipHistory} getRowId={(r) => r.id} />
      </SectionCard>
    </div>
  );
}

function groupLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const key = (x: Date) => x.toDateString();
  if (key(d) === key(today)) return "Today";
  if (key(d) === key(new Date(today.getTime() - 86_400_000))) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function ActivityTab({ m }: { m: MemberDetail }) {
  const groups: { label: string; items: MemberActivity[] }[] = [];
  for (const a of m.activity) {
    const label = groupLabel(a.at);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(a);
    else groups.push({ label, items: [a] });
  }
  return (
    <SectionCard title="Activity">
      <div className="px-5 py-4">
        {groups.map((g) => (
          <section key={g.label} className="mb-2">
            <h3 className="inline-block rounded-md bg-surface-page px-2 py-1 text-xs text-ink">{g.label}</h3>
            <ol>
              {g.items.map((a, i) => (
                <ActivityRow key={a.id} a={a} last={i === g.items.length - 1} />
              ))}
            </ol>
          </section>
        ))}
      </div>
    </SectionCard>
  );
}

export function CommunityTab({ m }: { m: MemberDetail }) {
  const columns: DataTableColumn<MemberSpace>[] = [
    {
      id: "space",
      header: "Space",
      cell: (s) => (
        <Link href={`/community/spaces/${s.id}`} className="font-medium text-ink hover:underline">
          {s.name}
        </Link>
      ),
    },
    { id: "role", header: "Role", cell: (s) => <Badge tone={s.role === "moderator" ? "brand" : "neutral"} className="capitalize">{s.role}</Badge> },
    { id: "joined", header: "Joined", cell: (s) => dayMonthYear(s.joinedAt) },
    { id: "posts", header: "Posts", cell: (s) => s.posts },
  ];
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Spaces joined", m.spaces.length],
          ["Connections", m.connections],
          ["Posts", m.posts],
        ].map(([k, v]) => (
          <Card key={k} className="p-5">
            <p className="text-sm text-ink-muted">{k}</p>
            <p className="mt-2 text-2xl font-medium">{v}</p>
          </Card>
        ))}
      </div>
      <SectionCard title="Spaces">
        <DataTable columns={columns} rows={m.spaces} getRowId={(s) => s.id} emptyState="Not a member of any spaces yet." />
      </SectionCard>
    </div>
  );
}
