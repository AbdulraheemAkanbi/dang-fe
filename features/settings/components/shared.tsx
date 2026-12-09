"use client";

import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import type { StaffPerson, StaffRole } from "@/services";
import { ROLE_NAME } from "../roles";

const TZ = "Africa/Lagos";

/** "Today, 11:04", "2 days ago, 16:40", "01 Nov 2026, 10:22". */
export function auditWhen(iso: string, now: number) {
  const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
  const t = new Date(iso).getTime();
  const time = new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  if (dayKey(t) === dayKey(now)) return `Today, ${time}`;
  if (dayKey(t) === dayKey(now - 86_400_000)) return `Yesterday, ${time}`;
  const days = Math.round((now - t) / 86_400_000);
  if (days < 7) return `${days} days ago, ${time}`;
  return `${dateLong(iso)}, ${time}`;
}

/** "14 Oct 2026". */
export const dateLong = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });

/** "Now", "2 hrs ago", "Yesterday", "3 days ago". */
export function lastActive(iso: string | null, now: number) {
  if (!iso) return "Now";
  const min = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (min < 5) return "Now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} ${Math.floor(min / 60) === 1 ? "hr" : "hrs"} ago`;
  const d = Math.round(min / 1440);
  return d <= 1 ? "Yesterday" : `${d} days ago`;
}

export function SettingsCard({ title, description, children, className }: { title: string; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-ink-muted">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

/** Label + hint on the left, control on the right. */
export function SettingRow({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4 last:border-0">
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium text-ink">{label}</p>
        )}
        {hint && <p className="mt-0.5 text-xs text-ink-subtle">{hint}</p>}
      </div>
      <div className="w-full sm:w-auto">{children}</div>
    </div>
  );
}

const ROLE_TONE: Record<StaffRole, string> = {
  SUPER_ADMIN: "bg-brand-50 text-brand-500",
  ADMIN: "bg-brand-50 text-brand-700",
  MODERATOR: "bg-blue-50 text-blue-600",
  EDITOR: "border border-line bg-surface-page text-ink-muted",
  OTHER: "border border-line bg-surface-page text-ink-muted",
};

export function RoleBadge({ role }: { role: StaffRole }) {
  return <Badge className={cn("px-2 py-0.5", ROLE_TONE[role])}>{role === "OTHER" ? "Staff" : ROLE_NAME[role]}</Badge>;
}

/** First name, or "You" for the signed-in admin. */
export const shortName = (p: Pick<StaffPerson, "id" | "name">, meId?: string) => (p.id === meId ? "You" : (p.name.split(" ")[0] ?? p.name));

export function PersonChip({ person, meId, empty = "—" }: { person: StaffPerson | null | undefined; meId?: string; empty?: string }) {
  if (!person) return <span className="text-ink-subtle">{empty}</span>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-ink">
      <Avatar name={person.name} src={person.avatarUrl} className="size-7" />
      {shortName(person, meId)}
    </span>
  );
}

/** Error card for a Settings section that failed to load (often a role without access). */
export function LoadError({ error, what }: { error: unknown; what: string }) {
  const status = (error as { status?: number } | null)?.status;
  return (
    <Card className="p-10 text-center text-sm text-ink-muted">
      {status === 403 ? `Your role can’t see ${what}. Ask the Owner or an Admin.` : error instanceof Error ? error.message : `Couldn’t load ${what}.`}
    </Card>
  );
}

/** Two-to-four option segmented control (Off/Low/Medium/High, CSV/JSON). */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: ReadonlyArray<{ value: T; label: string }>; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-surface-page p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn("h-8 rounded-md px-4 text-sm", o.value === value ? "bg-white font-medium text-ink shadow-sm" : "text-ink-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
