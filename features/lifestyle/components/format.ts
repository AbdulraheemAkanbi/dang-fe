const TIME_ZONE = "Africa/Lagos";

/** ISO -> "08 Oct 2026, 6:00 PM" */
export function formatDateTime(iso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value])
  );
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** ISO -> "04 Oct 2026" */
export function formatLongDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: TIME_ZONE, day: "2-digit", month: "short", year: "numeric" });
}
