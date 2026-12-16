"use client";

import { Check, Tag } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { useDirectoryFilters } from "../hooks/use-directory";
import type { Business, BusinessStatus, Service, VerificationState } from "../types";

const TZ = "Africa/Lagos";

/** "12 Oct 2026". */
export const dateShort = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });

/** "2 days ago", "Today", "Yesterday". */
export function daysAgoLabel(iso: string, now: number) {
  const d = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  return `${d} days ago`;
}

export const firstName = (name: string) => name.split(" ")[0] ?? name;

/** Days since the owner submitted (pending) or since we sent it back (needs changes). */
export const waitingDays = (b: Business, now: number) => {
  const v = b.verification;
  if (!v) return 0;
  return Math.max(0, Math.floor((now - new Date(v.closedAt ?? v.submittedAt).getTime()) / 86_400_000));
};

export function BusinessTile({ business, className }: { business: Pick<Business, "name" | "color" | "logoUrl">; className?: string }) {
  if (business.logoUrl)
    // eslint-disable-next-line @next/next/no-img-element -- remote logo from the API's storage
    return <img src={business.logoUrl} alt="" className={cn("size-10 shrink-0 rounded-lg bg-surface-page object-cover", className)} />;
  return (
    <span
      aria-hidden
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg text-base font-semibold text-white", className)}
      style={{ background: business.color }}
    >
      {business.name.replace(/^The\s+/i, "")[0]?.toUpperCase()}
    </span>
  );
}

export function VerifiedTick({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="Verified" className={cn("flex size-5 shrink-0 items-center justify-center rounded-full bg-success text-white", className)}>
      <Check className="size-3" strokeWidth={3} aria-hidden />
    </span>
  );
}

/** Business cell: tile, name (+ tick), owner. */
export function BusinessCell({ b, tick = true }: { b: Business; tick?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <BusinessTile business={b} />
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="truncate text-[15px] font-medium text-ink">{b.name}</span>
          {tick && b.status === "verified" && <VerifiedTick />}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-subtle">
          <Avatar name={b.owner.name} src={b.owner.avatarUrl} className="size-4" />
          <span className="truncate">{b.owner.name}</span>
        </span>
      </span>
    </span>
  );
}

const STATUS: Record<BusinessStatus, { label: string; tone: "success" | "warning" | "neutral" | "danger" }> = {
  verified: { label: "Verified", tone: "success" },
  unverified: { label: "Unverified", tone: "warning" },
  archived: { label: "Archived", tone: "neutral" },
  rejected: { label: "Rejected", tone: "danger" },
};

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  const s = STATUS[status];
  return (
    <Badge tone={s.tone} className={cn("whitespace-nowrap px-2.5 py-1 text-[13px]", status === "archived" && "border-0 bg-surface-page")}>
      {s.label}
    </Badge>
  );
}

export const STATE_LABEL: Record<VerificationState, string> = { pending: "Pending", changes: "Needs changes", rejected: "Rejected" };

export function StateBadge({ state }: { state: VerificationState }) {
  return (
    <Badge tone={state === "rejected" ? "danger" : "warning"} className="px-2.5 py-1 text-[13px]">
      {STATE_LABEL[state]}
    </Badge>
  );
}

/** "2 days" grey, 3–4 amber, 5+ red. */
export function WaitingPill({ days }: { days: number }) {
  const tone = days >= 5 ? "danger" : days >= 3 ? "warning" : "neutral";
  return (
    <Badge tone={tone} className={cn("whitespace-nowrap px-2.5 py-1 text-[13px]", tone === "neutral" && "border-0 bg-surface-page")}>
      {days <= 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`}
    </Badge>
  );
}

export function ServiceTile({ status }: { status: Service["status"] }) {
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", status === "suggested" ? "bg-[#fdf0e3] text-[#c2701f]" : "bg-brand-50 text-brand-500")}>
      <Tag className="size-4" aria-hidden />
    </span>
  );
}

export function ServiceStatusBadge({ status }: { status: Service["status"] }) {
  return (
    <Badge tone={status === "official" ? "success" : status === "retired" ? "neutral" : "warning"} className="px-2.5 py-1 text-[13px]">
      {status === "official" ? "Official" : status === "suggested" ? "Suggested" : "Retired"}
    </Badge>
  );
}

/** Picker options from `GET /admin/directory/filters` (industries, cities by country, service categories). */
export function useFilterOptions() {
  const { data } = useDirectoryFilters();
  const industries = [
    { value: "", label: "Every industry" },
    ...(data?.industries ?? []).map((i, n) => ({ value: i.value, label: i.value, count: i.count, divider: n === 0 })),
  ];
  const cities = [
    { value: "", label: "Everywhere" },
    ...(data?.countries ?? []).flatMap((g) =>
      g.cities.map((c, i) => ({ value: c.value, label: c.value, count: c.count, divider: i === 0, heading: i === 0 && g.country ? g.country : undefined }))
    ),
  ];
  const categories = (data?.categories ?? []).map((c) => c.value);
  return { industries, cities, categories, categoryCounts: data?.categories ?? [] };
}

export { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
