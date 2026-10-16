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