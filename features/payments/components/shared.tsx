import { ArrowLeft, Info, TrendingDown, TrendingUp, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_SIZES } from "@/features/learning-hub/schemas/course-filters.schema";
import { cn } from "@/lib/cn";
import type { SelectOption } from "@/types/common";
import type {
  PayCurrency,
  PlanStatus,
  RevenueSource,
  SubscriptionStatus,
  TransactionStatus,
} from "../types";

/* ---------------- Formatting ---------------- */

const TZ = "Africa/Lagos";

export const CURRENCY_SYMBOL: Record<PayCurrency, string> = { NGN: "₦", GBP: "£", USD: "$", EUR: "€" };

/** ₦8,000 / $15.00 USD / £12.50 GBP (foreign currencies always show cents, like the design). */
export function formatAmount(amount: number, currency: PayCurrency, withCode = true): string {
  if (currency !== "NGN")
    return `${CURRENCY_SYMBOL[currency]}${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${withCode ? ` ${currency}` : ""}`;
  return `₦${Math.round(amount).toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

/** 18_420_000 -> "₦18.42M" */
export function formatCompact(amount: number, currency: PayCurrency = "NGN"): string {
  const sym = CURRENCY_SYMBOL[currency];
  if (Math.abs(amount) >= 1_000_000) return `${sym}${(amount / 1_000_000).toFixed(2)}M`;
  if (Math.abs(amount) >= 1_000) return `${sym}${(amount / 1_000).toFixed(amount >= 100_000 ? 0 : 1)}K`;
  return `${sym}${currency === "NGN" ? Math.round(amount) : amount.toFixed(2)}`;
}
export const formatCompactNaira = (amount: number) => formatCompact(amount, "NGN");

/** "₦1.2M • $480.00" — one entry per currency, never converted. */
export function perCurrencyText(v: Partial<Record<PayCurrency, number>> | undefined, compact = true): string {
  const parts = Object.entries(v ?? {})
    .filter(([, n]) => n !== undefined)
    .map(([c, n]) => (compact ? formatCompact(n!, c as PayCurrency) : formatAmount(n!, c as PayCurrency)));
  return parts.length ? parts.join(" • ") : "—";
}

function parts(iso: string): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value])
  );
}

/** "02 Oct 2026" ("Sep", never "Sept") */
export const formatDate = (iso: string): string => {
  const p = parts(iso);
  return `${p.day} ${p.month} ${p.year}`;
};

/** "2 Oct" */
export const formatDayMonth = (iso: string): string => {
  const p = parts(iso);
  return `${Number(p.day)} ${p.month}`;
};

/** "10:42 AM" */
export const formatTime = (iso: string): string =>
  new Date(iso)
    .toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TZ })
    .toUpperCase();

/** "02 Oct 2026, 11:20 AM" */
export const formatDateTime = (iso: string): string => `${formatDate(iso)}, ${formatTime(iso)}`;

/* ---------------- Avatars ---------------- */

const AVATAR_TONES = [
  "bg-[#e0874a]",
  "bg-[#4a7fe8]",
  "bg-[#3fb39a]",
  "bg-[#8a5ce6]",
  "bg-[#d653a4]",
  "bg-[#e0a63c]",
  "bg-[#4fb36e]",
] as const;

function avatarTone(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length] ?? AVATAR_TONES[0];
}

export function initials(name: string): string {
  return name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function SolidAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 select-none items-center justify-center rounded-full text-[13px] font-medium text-white",
        avatarTone(name),
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

export function PersonCell({ name, email }: { name: string; email: string }) {
  return (
    <span className="flex items-center gap-3">
      <SolidAvatar name={name} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-ink">{name}</span>
        <span className="block max-w-[180px] truncate text-xs text-ink-muted">{email}</span>
      </span>
    </span>
  );
}

export function TwoLine({ top, bottom, className }: { top: ReactNode; bottom?: ReactNode; className?: string }) {
  return (
    <span className={cn("block", className)}>
      <span className="block text-ink">{top}</span>
      {bottom && <span className="block text-xs text-ink-muted">{bottom}</span>}
    </span>
  );
}

/* ---------------- Badges ---------------- */

const TX_STATUS: Record<TransactionStatus, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  successful: { label: "Successful", tone: "success" },
  pending: { label: "Pending", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
};

export function TxStatusBadge({ status }: { status: TransactionStatus }) {
  const s = TX_STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export const SUB_STATUS: Record<SubscriptionStatus, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  active: { label: "Active", tone: "success" },
  past_due: { label: "Past due", tone: "warning" },
  paused: { label: "Paused", tone: "neutral" },
  // Still has access until the period ends.
  scheduled_cancel: { label: "Active", tone: "success" },
  expired: { label: "Expired", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export function SubStatusBadge({ status }: { status: SubscriptionStatus }) {
  const s = SUB_STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

const PLAN_STATUS: Record<PlanStatus, { label: string; tone: "success" | "neutral" | "warning" }> = {
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
  draft: { label: "Draft", tone: "warning" },
};

export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  const s = PLAN_STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export const SOURCE_COLOR: Record<RevenueSource, string> = {
  membership: "#5f55ec",
  course: "#e5a13a",
  event: "#d653c1",
  other: "#8b909a",
};

export function SourceDot({ source, label }: { source: RevenueSource; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-ink">
      <span className="size-2 shrink-0 rounded-full" style={{ background: SOURCE_COLOR[source] }} />
      {label}
    </span>
  );
}

/* ---------------- KPI card ---------------- */

interface KpiCardProps {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  icon?: ReactNode;
  iconClassName?: string;
  /** "+12.6%"; `good` decides the colour, `up` the arrow. */
  trend?: { text: string; up: boolean; good: boolean; periodLabel: string };
  valueClassName?: string;
  href?: string;
  active?: boolean;
  loading?: boolean;
}

export function KpiCard({
  label,
  value,
  caption,
  icon,
  iconClassName,
  trend,
  valueClassName,
  href,
  active,
  loading,
}: KpiCardProps) {
  const TrendIcon = trend?.up ? TrendingUp : TrendingDown;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-ink-muted">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-28" />
          ) : (
            <p className={cn("mt-1.5 font-heading text-[26px] font-medium leading-9 tracking-tight", valueClassName)}>
              {value}
            </p>
          )}
        </div>
        {icon && (
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg text-white", iconClassName)}>
            {icon}
          </span>
        )}
      </div>
      {caption && <p className="mt-1 text-xs text-ink-muted">{caption}</p>}
      {trend && !loading && (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-muted">
          <span className={cn("inline-flex items-center gap-1 font-medium", trend.good ? "text-success" : "text-danger")}>
            <TrendIcon className="size-3.5" aria-hidden />
            {trend.text}
          </span>
          {trend.periodLabel}
        </p>
      )}
    </>
  );
  const className = cn("block p-5", href && "transition-colors hover:border-brand-200", active && "border-brand-500 ring-1 ring-brand-500");
  return href ? (
    <Link href={href} aria-current={active ? "true" : undefined} className={cn("rounded-card border border-line bg-surface-card shadow-card", className)}>
      {body}
    </Link>
  ) : (
    <Card className={className}>{body}</Card>
  );
}

/* ---------------- Filters ---------------- */

/** Native select that reads "Status: All" like the design. */
export function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T | "";
  options: readonly SelectOption<T>[];
  onChange: (value: T | "") => void;
  className?: string;
}) {
  return (
    <Select
      aria-label={label}
      variant="filter"
      className={cn("h-10 min-w-[150px] text-ink", className)}
      value={value}
      onChange={(e) => onChange(e.target.value as T | "")}
      options={[
        { value: "", label: `${label}: All` },
        ...options.map((o) => ({ value: o.value, label: `${label}: ${o.label}` })),
      ]}
    />
  );
}

export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-3 pr-1.5 text-[13px] text-brand-500">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="rounded-full p-0.5 hover:bg-brand-100"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

export function InfoNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex gap-2.5 rounded-lg border border-brand-200 bg-brand-50 p-3.5 text-[13px] leading-5 text-brand-700", className)}>
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function ListFooter({
  page,
  totalPages,
  pageSize,
  summary,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  summary: ReactNode;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: (typeof PAGE_SIZES)[number]) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-5">
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-muted">
        <label htmlFor="payments-page-size">Show per page</label>
        <Select
          id="payments-page-size"
          variant="filter"
          className="min-w-[72px] text-ink"
          value={String(pageSize)}
          onChange={(e) => onPageSizeChange(Number(e.target.value) as (typeof PAGE_SIZES)[number])}
          options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
        />
        <span>{summary}</span>
      </div>
      <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-medium">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

/** Label/value rows used by plan configuration and current subscription. */
export function DetailRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-6 py-3.5 text-sm">
          <dt className="shrink-0 text-ink-muted">{r.label}</dt>
          <dd className="text-right text-ink">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const DOT_TONE = {
  success: "bg-success",
  danger: "bg-danger",
  brand: "bg-brand-500",
  neutral: "bg-ink-subtle",
  warning: "bg-[#e5a13a]",
} as const;

export function Timeline({
  items,
}: {
  items: { id: string; tone: keyof typeof DOT_TONE; title: ReactNode; detail?: ReactNode; meta: ReactNode }[];
}) {
  return (
    <ol>
      {items.map((item, i) => (
        <li key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
          {i < items.length - 1 && (
            <span aria-hidden className="absolute bottom-0 left-[4.5px] top-4 w-px bg-line" />
          )}
          <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", DOT_TONE[item.tone])} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">{item.title}</p>
            {item.detail && <p className="mt-0.5 text-xs leading-5 text-ink-muted">{item.detail}</p>}
            <p className="mt-0.5 text-xs text-ink-subtle">{item.meta}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-sm text-ink hover:text-brand-500">
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
