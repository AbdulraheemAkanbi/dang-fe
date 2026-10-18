import type { Currency } from "@/types/common";

const TIME_ZONE = "Africa/Lagos";

const CURRENCY_SYMBOL: Readonly<Record<Currency, string>> = {
  NGN: "₦",
  USD: "$",
};

/** 3132 -> "3,132" */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-NG").format(value);
}

/** 4_800_000 -> "₦4.8M" (compact, for stat tiles) */
export function formatCompactMoney(amount: number, currency: Currency): string {
  const compact = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);
  return `${CURRENCY_SYMBOL[currency]}${compact}`;
}

/** { 250, USD } -> "$ 250" (matches the table design) */
export function formatPrice(amount: number, currency: Currency): string {
  return `${CURRENCY_SYMBOL[currency]} ${formatNumber(amount)}`;
}

export function formatPercent(value: number): string {
  return `${value}%`;
}

function dateParts(iso: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(iso));
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

/** ISO -> "25 sep 2026" */
export function formatShortDate(iso: string): string {
  const p = dateParts(iso);
  return `${p.day} ${p.month?.toLowerCase()} ${p.year}`;
}

/** ISO -> "Sat, 11 oct, 2025 - 11:00 AM" */
export function formatSessionDate(iso: string): string {
  const p = dateParts(iso);
  const time = `${p.hour}:${p.minute} ${p.dayPeriod?.toUpperCase()}`;
  return `${p.weekday}, ${p.day} ${p.month?.toLowerCase()}, ${
    p.year
  } - ${time}`;
}

export function formatMoney(amount: number, currency: Currency): string {
  return `${CURRENCY_SYMBOL[currency]}${formatNumber(amount)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

export function toYmd(iso: string): string {
  const p = dateParts(iso);
  const month = String(new Date(`${p.month} 1, 2000`).getMonth() + 1).padStart(
    2,
    "0"
  );
  return `${p.year}-${month}-${p.day?.padStart(2, "0")}`;
}

export function formatMetaDate(iso: string): string {
  const p = dateParts(iso);
  return `${p.month} ${p.day} ${p.year}`;
}

/** "Today, 11:00 AM" | "Tomorrow, 11:00 AM" | "25 sep 2026, 11:00 AM" */
export function formatSessionWhen(iso: string, now: Date = new Date()): string {
  const p = dateParts(iso);
  const time = `${p.hour}:${p.minute} ${p.dayPeriod?.toUpperCase()}`;
  const day = toYmd(iso);
  if (day === toYmd(now.toISOString())) return `Today, ${time}`;
  if (day === toYmd(new Date(now.getTime() + 86_400_000).toISOString()))
    return `Tomorrow, ${time}`;
  return `${p.day} ${p.month?.toLowerCase()} ${p.year}, ${time}`;
}

/** 2300 -> "2.3k", 424 -> "424" */
export function formatCount(value: number): string {
  if (value < 1000) return String(value);
  return `${(value / 1000)
    .toFixed(value >= 10_000 ? 0 : 1)
    .replace(/\.0$/, "")}k`;
}

/** ISO -> "Jan 2026" */
export function formatMonthYear(iso: string): string {
  const p = dateParts(iso);
  return `${p.month} ${p.year}`;
}

/** ISO -> "12 Mar 2025" */
export function formatDayMonthYear(iso: string): string {
  const p = dateParts(iso);
  return `${p.day} ${p.month} ${p.year}`;
}

/** Compact feed timestamp: "now", "2m", "33m", "3h", "2d", "5w". */
export function formatRelativeShort(
  iso: string,
  now: Date = new Date()
): string {
  const seconds = Math.max(
    0,
    Math.round((now.getTime() - new Date(iso).getTime()) / 1000)
  );
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : `${Math.floor(days / 7)}w`;
}

/** Table-friendly: "Just now", "10 sec ago", "1hr ago", "Yesterday", "2 days ago", "1 month ago". */
export function formatRelativeLong(
  iso: string,
  now: Date = new Date()
): string {
  const seconds = Math.max(
    0,
    Math.round((now.getTime() - new Date(iso).getTime()) / 1000)
  );
  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds} sec ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 2) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.floor(days / 365);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
}
