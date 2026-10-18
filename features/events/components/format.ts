const TZ = "Africa/Lagos";

function parts(iso: string, opts: Intl.DateTimeFormatOptions): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...opts }).formatToParts(new Date(iso)).map((p) => [p.type, p.value])
  );
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** "12th Sept, 2026" */
export function formatEventDay(iso: string): string {
  const p = parts(iso, { day: "numeric", month: "short", year: "numeric" });
  const month = p.month === "Sep" ? "Sept" : p.month;
  return `${ordinal(Number(p.day))} ${month}, ${p.year}`;
}

/** "12 - 3pm" / "9:30am - 11am" */
export function formatTimeRange(startIso: string, endIso: string): string {
  const fmt = (iso: string, withPeriod: boolean) => {
    const p = parts(iso, { hour: "numeric", minute: "2-digit", hour12: true });
    const t = p.minute === "00" ? p.hour : `${p.hour}:${p.minute}`;
    return withPeriod ? `${t}${p.dayPeriod?.toLowerCase()}` : t;
  };
  const samePeriod = parts(startIso, { hour: "numeric", hour12: true }).dayPeriod === parts(endIso, { hour: "numeric", hour12: true }).dayPeriod;
  return `${fmt(startIso, !samePeriod)} - ${fmt(endIso, true)}`;
}

/** "07:00 AM" */
export function formatClock(iso: string): string {
  const p = parts(iso, { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** "Jul 26, 2026 · 2:00 PM" */
export function formatCardDate(iso: string): string {
  const p = parts(iso, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  return `${p.month} ${p.day}, ${p.year} · ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** "In 13 days" / "In 5 hrs" / "Starting soon" */
export function formatCountdown(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "Starting soon";
  const hours = Math.round(ms / 3_600_000);
  if (hours < 24) return `In ${hours || 1} hr${hours > 1 ? "s" : ""}`;
  const days = Math.round(hours / 24);
  return `In ${days} day${days > 1 ? "s" : ""}`;
}

/** "47:23" or "1:02:05" */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return h ? `${h}:${mm}:${String(s).padStart(2, "0")}` : `${mm}:${String(s).padStart(2, "0")}`;
}

/** 100000 -> "₦100K" */
export function formatRevenue(amount: number): string {
  if (amount === 0) return "Free";
  return `₦${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(amount)}`;
}
