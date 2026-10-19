"use client";

import { ArrowDownUp, CalendarDays, Globe, QrCode, ShieldCheck, ShieldAlert, SquarePlus, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { Logo } from "@/components/layout/logo";
import { formatMoney, formatRelativeLong } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { PLANS } from "../data/mock";
import { useResetPassword, useRevokeSession, useSetTwoFactor } from "../hooks/use-members";
import type { MemberDetail, Payment } from "../types";
import { useMemberDialog } from "./member-header";
import { EngagementHealth, SectionCard } from "./member-profile-tabs";
import { dayMonthYear } from "./shared";

const PAYMENT_STATUS: Record<Payment["status"], { label: string; tone: "success" | "danger" | "neutral" }> = {
  paid: { label: "Paid", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
};

function StatTile({ label, value, icon: Icon, tint }: { label: string; value: string; icon: typeof CalendarDays; tint: string }) {
  return (
    <Card className="flex items-center justify-between gap-4 p-5">
      <div>
        <p className="text-sm text-ink-muted">{label}</p>
        <p className="mt-2 text-2xl font-medium">{value}</p>
      </div>
      <span className={`flex size-11 items-center justify-center rounded-lg text-white ${tint}`}>
        <Icon className="size-5" aria-hidden />
      </span>
    </Card>
  );
}

export function PaymentTab({ m }: { m: MemberDetail }) {
  const plan = PLANS[m.plan];
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50>(10);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return m.payments
      .filter((p) => !s || p.invoice.toLowerCase().includes(s) || p.type.toLowerCase().includes(s))
      .sort((a, b) => (sort === "newest" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [m.payments, q, sort]);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const visible = rows.slice((current - 1) * pageSize, current * pageSize);
  const monthly = plan.interval === "year" ? Math.round(plan.price / 12) : plan.price;

  const columns: DataTableColumn<Payment>[] = [
    { id: "type", header: "Type", cell: (p) => <span className="text-ink">{p.type}</span> },
    { id: "invoice", header: "Invoice", cell: (p) => p.invoice },
    { id: "date", header: "Date", cell: (p) => <span className="whitespace-nowrap">{dayMonthYear(p.date)}</span> },
    { id: "amount", header: "Amount", cell: (p) => formatMoney(p.amount, "NGN") },
    { id: "status", header: "Status", cell: (p) => <Badge tone={PAYMENT_STATUS[p.status].tone}>● {PAYMENT_STATUS[p.status].label}</Badge> },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-3">
        <StatTile label="Plan" value={plan.name} icon={CalendarDays} tint="bg-brand-500" />
        <StatTile label="Amount" value={plan.price ? `${formatMoney(monthly, "NGN")}/mo` : "Free"} icon={UsersRound} tint="bg-pink-accent" />
        <StatTile label="Next charge" value={plan.price ? dayMonthYear(m.currentPeriod.end) : "—"} icon={SquarePlus} tint="bg-success-accent" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <h2 className="mr-auto text-[15px] font-medium">Payment History</h2>
          <SearchInput aria-label="Search payments" placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} wrapperClassName="w-full sm:w-64" />
          <DropdownMenu
            label="Sort payments"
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
        </div>
        <DataTable columns={columns} rows={visible} getRowId={(p) => p.id} emptyState={m.payments.length ? "No payments match your search." : "No payments yet — this member is on the free plan."} />
        {rows.length > 0 && (
          <div className="border-t border-line px-5 py-4">
            <TableFooter page={current} totalPages={totalPages} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
          </div>
        )}
      </Card>
    </div>
  );
}

export function AccountTab({ m }: { m: MemberDetail }) {
  const info: [string, string][] = [
    ["Full Name", m.name],
    ["Email Address", m.email],
    ["Phone Number", m.phone || "—"],
    ["Date of Birth", new Date(m.dateOfBirth).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })],
    ["Location", m.location],
    ["Timezone", m.timezone],
    ["Job Title", m.jobTitle],
    ["Member ID", m.memberId],
  ];
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <SectionCard title="Personal Information">
          <dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2">
            {info.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-muted">{k}</dt>
                <dd className="mt-1 break-words text-[15px] font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>
        <EngagementHealth m={m} />
      </div>
      <SectionCard title="Business Profiles">
        <div className="space-y-4 p-5">
          {m.businesses.length === 0 && <p className="py-10 text-center text-sm text-ink-subtle">No business profiles added yet.</p>}
          {m.businesses.map((b, i) => (
            <article
              key={b.id}
              className="relative overflow-hidden rounded-xl p-5 text-white"
              style={{ background: i % 2 ? "linear-gradient(135deg,#6d28d9,#a855f7)" : "linear-gradient(135deg,#86198f,#be185d)" }}
            >
              <span aria-hidden className="absolute -right-10 -top-16 size-48 rounded-full bg-white/10" />
              <div className="relative flex items-start justify-between">
                <Logo size="sm" tone="white" />
                <QrCode className="size-9 opacity-90" aria-hidden />
              </div>
              <div className="relative mt-4 flex items-center gap-3">
                <Avatar name={m.name} src={m.avatarUrl} className="size-12 ring-2 ring-white/40" />
                <div className="leading-tight">
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs opacity-80">{b.role}</p>
                  <p className="text-xs opacity-80">{b.business}</p>
                </div>
              </div>
              <p className="relative mt-5 text-xs opacity-90">{b.tagline}</p>
              <div className="relative mt-2 flex items-end justify-between">
                <div className="flex gap-1.5">
                  {b.tags.map((t) => (
                    <span key={t} className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">{t}</span>
                  ))}
                </div>
                <span className="text-xs opacity-90">{b.location}</span>
              </div>
            </article>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

export function SecurityTab({ m }: { m: MemberDetail }) {
  const push = useToastStore((s) => s.push);
  const setDialog = useMemberDialog((s) => s.set);
  const reset = useResetPassword();
  const twoFactor = useSetTwoFactor();
  const revoke = useRevokeSession();
  const [confirm, setConfirm] = useState<"reset" | "2fa" | null>(null);
  const issues = [!m.twoFactor && "Two-factor authentication is off", m.flags.flagged && "Account has been flagged"].filter(Boolean) as string[];

  const row = (title: string, caption: string, action: React.ReactNode) => (
    <div className="flex items-center justify-between gap-4 border-b border-line py-4 last:border-0">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-ink-muted">{caption}</p>
      </div>
      {action}
    </div>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <SectionCard title="Sign-in security">
          <div className="px-5">
            {row("Password", `Last changed ${formatRelativeLong(m.passwordChangedAt)}`, <Button size="sm" variant="outline" className="rounded-full" onClick={() => setConfirm("reset")}>Reset</Button>)}
            {row(
              "Two-factor authentication",
              m.twoFactor ? "Authenticator app enabled" : "Not enabled",
              <Button size="sm" variant="outline" className="rounded-full" onClick={() => setConfirm("2fa")}>
                {m.twoFactor ? "Manage 2FA" : "Require 2FA"}
              </Button>
            )}
            {row(
              "Recovery codes",
              m.twoFactor ? `${m.recoveryCodes.length} unused recovery codes` : "Available once 2FA is on",
              <Button size="sm" variant="outline" className="rounded-full" disabled={!m.twoFactor} onClick={() => setDialog("codes")}>View Codes</Button>
            )}
          </div>
        </SectionCard>
        <SectionCard title="Active Sessions">
          <ul className="px-5">
            {m.sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-4 border-b border-line py-4 last:border-0">
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                  <Globe className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{s.device}</p>
                  <p className="text-xs text-ink-muted">
                    {s.location}
                    {s.current && " · Current session"}
                  </p>
                </div>
                {s.current ? (
                  <span className="text-xs font-medium text-success">Now</span>
                ) : (
                  <span className="flex items-center gap-3 text-xs">
                    <span className="text-ink-muted">{formatRelativeLong(s.lastSeen)}</span>
                    <button
                      type="button"
                      disabled={revoke.isPending}
                      onClick={() =>
                        revoke.mutate({ id: m.id, sessionId: s.id }, { onSuccess: () => push({ tone: "success", title: `Signed out of ${s.device}` }) })
                      }
                      className="font-medium text-danger hover:underline disabled:opacity-50"
                    >
                      Revoke
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
      <SectionCard title="Security Status" className="self-start">
        <div className="p-5">
          <span className={`flex size-14 items-center justify-center rounded-xl ${issues.length ? "bg-warning-soft text-warning" : "bg-brand-50 text-brand-500"}`}>
            {issues.length ? <ShieldAlert className="size-7" aria-hidden /> : <ShieldCheck className="size-7" aria-hidden />}
          </span>
          {issues.length ? (
            <>
              <p className="mt-4 font-medium">Needs attention</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-ink-muted">
                {issues.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </>
          ) : (
            <>
              <p className="mt-4 font-medium">Account is protected</p>
              <p className="text-sm text-ink-muted">No security issues detected.</p>
            </>
          )}
        </div>
      </SectionCard>

      <ConfirmDialog
        open={confirm === "reset"}
        title="Send a password reset?"
        description={`${m.name} will get an email with a link to set a new password. Their current sessions stay signed in.`}
        confirmLabel="Send reset link"
        tone="primary"
        loading={reset.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => reset.mutate(m.id, { onSuccess: () => { push({ tone: "success", title: "Reset link sent", description: m.email }); setConfirm(null); } })}
      />
      <ConfirmDialog
        open={confirm === "2fa"}
        title={m.twoFactor ? "Turn off two-factor authentication?" : "Require two-factor authentication?"}
        description={
          m.twoFactor
            ? "Only do this if the member has lost access to their authenticator. Their recovery codes will stop working."
            : "They'll be asked to set up an authenticator app the next time they sign in."
        }
        confirmLabel={m.twoFactor ? "Turn off 2FA" : "Require 2FA"}
        tone={m.twoFactor ? "danger" : "primary"}
        loading={twoFactor.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          twoFactor.mutate(
            { id: m.id, enabled: !m.twoFactor },
            { onSuccess: () => { push({ tone: "success", title: m.twoFactor ? "Two-factor turned off" : "Two-factor required" }); setConfirm(null); } }
          )
        }
      />
    </div>
  );
}
