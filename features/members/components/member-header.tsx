"use client";

import { ArrowLeft, Briefcase, AtSign, MapPin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { create } from "zustand";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useMember } from "../hooks/use-members";
import { ChangeMembershipDrawer, RecoveryCodesDialog, SuspendDialog, WarnDialog } from "./member-actions";
import { MessageDrawer } from "./message-drawer";
import { monthYear, PlanBadge, StatusPill } from "./shared";

/** Which member-level dialog is open; shared by the header and every tab. */
type MemberDialog = "message" | "plan" | "suspend" | "warn" | "codes" | null;
export const useMemberDialog = create<{ open: MemberDialog; set: (d: MemberDialog) => void }>((set) => ({
  open: null,
  set: (open) => set({ open }),
}));

const TABS = [
  { label: "Member Profile", path: "" },
  { label: "Membership", path: "/membership" },
  { label: "Activity", path: "/activity" },
  { label: "Community", path: "/community" },
  { label: "Payment", path: "/payment" },
  { label: "Account", path: "/account" },
  { label: "Security", path: "/security" },
  { label: "Rewards", path: "/rewards" },
];

/** Decorative light-streak banner (no image asset needed). */
const BANNER = [
  "linear-gradient(115deg, transparent 0 22%, rgb(255 237 180 / 0.85) 25%, transparent 29%, transparent 55%, rgb(255 244 214 / 0.7) 58%, transparent 61%)",
  "linear-gradient(115deg, #0b1d3a 0%, #17325e 14%, #f97316 22%, #fbbf24 27%, #c2410c 33%, #0f2747 42%, #1d4ed8 50%, #f59e0b 57%, #ea580c 64%, #0b1d3a 76%, #1e3a8a 100%)",
].join(", ");

export function MemberShell({ memberId, children }: { memberId: string; children: ReactNode }) {
  const pathname = usePathname();
  const { data: m, isLoading, isError } = useMember(memberId);
  const { open, set } = useMemberDialog();
  const base = `/members/${memberId}`;

  // Dialogs belong to this member page; don't carry one over to the next member.
  useEffect(() => () => set(null), [memberId, set]);

  if (isError)
    return (
      <Card className="p-10 text-center">
        <p className="text-ink">This member couldn&apos;t be found.</p>
        <Link href="/members/all" className="mt-3 inline-block text-sm font-medium text-brand-500 underline">
          Back to Members
        </Link>
      </Card>
    );

  return (
    <div className="space-y-6">
      <Link href="/members/all" className="inline-flex items-center gap-1.5 text-sm text-ink hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Back to Members
      </Link>

      <Card className="overflow-hidden">
        <div className="relative h-40" style={{ background: BANNER }}>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/10 via-transparent to-black/30" />
          {m && (
            <button
              type="button"
              onClick={() => set("message")}
              className="absolute right-6 top-1/2 h-10 -translate-y-1/2 rounded-lg bg-white px-4 text-sm font-medium text-ink shadow hover:bg-surface-page"
            >
              Send Message
            </button>
          )}
        </div>
        <div className="flex flex-col gap-6 px-6 pb-6 lg:flex-row lg:items-end">
          <div className="-mt-16 flex items-start gap-5">
            {m ? (
              <Avatar name={m.name} src={m.avatarUrl} className="size-36 shrink-0 rounded-full border-[6px] border-white bg-white" />
            ) : (
              <Skeleton className="size-36 rounded-full border-[6px] border-white" />
            )}
            <div className="mt-20">
              {isLoading || !m ? (
                <Skeleton className="h-14 w-64" />
              ) : (
                <>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-2xl font-medium">{m.name}</span>
                    <PlanBadge plan={m.plan} upper />
                    {m.status !== "active" && <StatusPill status={m.status} />}
                  </p>
                  <p className="text-sm text-ink-muted">Member since {monthYear(m.joinedAt, true)}</p>
                  <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
                    <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{m.location}</span>
                    <span className="inline-flex items-center gap-1"><Briefcase className="size-3.5" aria-hidden />{m.industry}</span>
                    <span className="inline-flex items-center gap-1"><AtSign className="size-3.5" aria-hidden />{m.username}</span>
                  </p>
                </>
              )}
            </div>
          </div>
          <dl className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4 lg:ml-auto lg:max-w-[600px]">
            {(m
              ? [
                  ["Posts", m.posts],
                  ["Following", m.following],
                  ["Followers", m.followers],
                  ["Streaks", m.streaks],
                ]
              : [["Posts"], ["Following"], ["Followers"], ["Streaks"]]
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse items-center rounded-lg border border-line py-3">
                <dt className="text-sm text-ink-muted">{label}</dt>
                <dd className="text-2xl font-medium">{value === undefined ? "—" : formatNumber(Number(value))}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      <nav aria-label="Member sections" className="flex flex-wrap gap-3 border-b border-line pb-6">
        {TABS.map((t) => {
          const href = `${base}${t.path}`;
          const active = t.path === "" ? pathname === base : pathname.startsWith(href);
          return (
            <Link
              key={t.label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center rounded-lg border px-4 text-sm transition-colors",
                active ? "border-ink bg-ink font-medium text-white" : "border-line bg-white text-ink hover:bg-surface-page"
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {children}

      <MessageDrawer member={open === "message" && m ? m : null} onClose={() => set(null)} />
      <ChangeMembershipDrawer member={open === "plan" && m ? m : null} onClose={() => set(null)} />
      <SuspendDialog member={open === "suspend" && m ? m : null} onClose={() => set(null)} />
      <WarnDialog member={open === "warn" && m ? m : null} onClose={() => set(null)} />
      {m && <RecoveryCodesDialog codes={m.recoveryCodes} open={open === "codes"} onClose={() => set(null)} />}
    </div>
  );
}
