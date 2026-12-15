"use client";

import { CalendarDays, ChevronDown, FileDown, House, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { create } from "zustand";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { useToastStore } from "@/stores/toast-store";
import { eventsService } from "@/services/events.service";
import { CreateEventDrawer } from "./create-event-drawer";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/events", exact: true },
  { label: "All Events", href: "/events/all" },
  { label: "Live sessions", href: "/events/live" },
  { label: "Calendar", href: "/events/calendar" },
];

export const RANGES = [
  { id: "7d", label: "last 7 days", days: 7 },
  { id: "30d", label: "last 30 days", days: 30 },
  { id: "90d", label: "last 90 days", days: 90 },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];

interface EventsUiState {
  range: RangeId;
  creating: boolean;
  setRange: (range: RangeId) => void;
  setCreating: (open: boolean) => void;
}

/** Page-level UI state shared by the header and the tabs (date range, create drawer). */
export const useEventsUi = create<EventsUiState>((set) => ({
  range: "30d",
  creating: false,
  setRange: (range) => set({ range }),
  setCreating: (creating) => set({ creating }),
}));

export function rangeBounds(id: RangeId): { from: string; to: string } {
  const days = RANGES.find((r) => r.id === id)?.days ?? 30;
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  const from = new Date(to.getTime() - days * 86_400_000);
  return { from: from.toISOString(), to: to.toISOString() };
}

const toolbarButton =
  "inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm text-ink hover:bg-surface-page";

async function exportCsv(): Promise<void> {
  const list = await eventsService.list({ bucket: "all", search: "", sort: "newest", page: 1, pageSize: 50 });
  const rows = [
    ["Title", "Category", "Format", "Starts", "Registrations", "Capacity", "Price", "Status"],
    ...list.items.map((e) => [e.title, e.category, e.format, e.startsAt, String(e.registrations), String(e.capacity), String(e.price), e.status]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "dang-events.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function EventsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const push = useToastStore((s) => s.push);
  const { range, setRange, creating, setCreating } = useEventsUi();
  const overview = pathname === "/events";
  const crumb = overview ? "Overview" : "All events";
  const rangeLabel = RANGES.find((r) => r.id === range)?.label ?? "last 30 days";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">{overview ? "Events" : "All Events"}</h1>
          <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
            <House className="size-3.5" aria-hidden />
            <span aria-hidden>/</span>
            <Link href="/dashboard" className="hover:text-ink">
              Dashboard
            </Link>
            <span aria-hidden>/</span>
            <span className="text-ink" aria-current="page">
              {crumb}
            </span>
          </nav>
        </div>
        <div className="flex flex-wrap gap-3 lg:gap-5">
          <DropdownMenu
            label="Export events"
            triggerClassName={toolbarButton}
            trigger={
              <>
                <FileDown className="size-4" aria-hidden /> Export <ChevronDown className="size-4" aria-hidden />
              </>
            }
            items={[
              {
                id: "csv",
                label: "Export as CSV",
                onSelect: () =>
                  exportCsv().then(
                    () => push({ tone: "success", title: "Events exported" }),
                    () => push({ tone: "error", title: "Export failed" })
                  ),
              },
              { id: "pdf", label: "Print / Save as PDF", onSelect: () => window.print() },
            ]}
          />
          <DropdownMenu
            label="Date range"
            triggerClassName={toolbarButton}
            trigger={
              <>
                <CalendarDays className="size-4" aria-hidden /> {rangeLabel}
              </>
            }
            items={RANGES.map((r) => ({ id: r.id, label: r.label, onSelect: () => setRange(r.id) }))}
          />
          <Button variant="dark" size="lg" className="h-11 px-5" onClick={() => setCreating(true)}>
            Create Events <Plus className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
      <TabNav items={TABS} ariaLabel="Events sections" />
      {children}
      <CreateEventDrawer open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
