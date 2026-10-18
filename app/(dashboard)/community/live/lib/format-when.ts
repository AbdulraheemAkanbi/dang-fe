/** "Tomorrow • 7:00 PM", "Today • 3:30 PM", "Mon, 12 Oct • 7:00 PM" */
export function formatUpcomingWhen(
  iso: string,
  now: Date = new Date()
): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const startOfDay = (x: Date): number =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOfDay(d) - startOfDay(now)) / 86_400_000);
  if (diffDays === 0) return `Today • ${time}`;
  if (diffDays === 1) return `Tomorrow • ${time}`;
  const date = d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${date} • ${time}`;
}

export function formatClock(d: Date = new Date()): string {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
