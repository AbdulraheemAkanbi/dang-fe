"use client";

import { CalendarDays, ChevronDown, FileDown, FileUp, House, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { useToastStore } from "@/stores/toast-store";
import { membersService } from "../api/members.service";
import { PLANS } from "../data/mock";
import { AddMemberDialog, ImportMembersDialog } from "./member-dialogs";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/members", exact: true },
  { label: "All Members", href: "/members/all" },
];

export const RANGES = [
  { id: "7d", label: "last 7 days", days: 7 },
  { id: "30d", label: "last 30 days", days: 30 },
  { id: "90d", label: "last 90 days", days: 90 },
  { id: "365d", label: "last 12 months", days: 365 },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];

interface MembersUi {
  range: RangeId;
  dialog: "add" | "import" | null;
  setRange: (r: RangeId) => void;
  setDialog: (d: MembersUi["dialog"]) => void;
}

export const useMembersUi = create<MembersUi>((set) => ({
  range: "30d",
  dialog: null,
  setRange: (range) => set({ range }),
  setDialog: (dialog) => set({ dialog }),
}));

export function rangeBounds(id: RangeId): { from: string; to: string } {
  const days = RANGES.find((r) => r.id === id)?.days ?? 30;
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  return { from: new Date(to.getTime() - days * 86_400_000).toISOString(), to: to.toISOString() };
}

async function exportMembers(format: "csv" | "json"): Promise<void> {
  const list = await membersService.list({ status: "all", search: "", sort: "newest", attention: "", page: 1, pageSize: 50 });
  const rows = list.items.map((m) => ({
    member_id: m.memberId,
    name: m.name,
    username: m.username,
    email: m.email,
    plan: PLANS[m.plan].name,
    status: m.status,
    joined: m.joinedAt,
    engagement: m.engagement,
  }));
  const body =
    format === "json"
      ? JSON.stringify(rows, null, 2)
      : [Object.keys(rows[0] ?? {}).join(","), ...rows.map((r) => Object.values(r).map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([body], { type: format === "json" ? "application/json" : "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `dang-members.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}

const toolbarButton = "inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm text-ink hover:bg-surface-page";

export function MembersShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const push = useToastStore((s) => s.push);
  const { range, setRange, dialog, setDialog } = useMembersUi();
  const overview = pathname === "/members";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Members</h1>
          <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
            <House className="size-3.5" aria-hidden />
            <span aria-hidden>/</span>
            <Link href="/dashboard" className="hover:text-ink">
              Dashboard
            </Link>
            <span aria-hidden>/</span>
            <span className="text-ink" aria-current="page">
              {overview ? "Overview" : "Members"}
            </span>
          </nav>
        </div>
        <div className="flex flex-wrap gap-3 lg:gap-4">
          <DropdownMenu
            label="Export members"
            triggerClassName={toolbarButton}
            trigger={
              <>
                <FileDown className="size-4" aria-hidden /> Export <ChevronDown className="size-4" aria-hidden />
              </>
            }
            items={(["csv", "json"] as const).map((f) => ({
              id: f,
              label: `Export as ${f.toUpperCase()}`,
              onSelect: () =>
                exportMembers(f).then(
                  () => push({ tone: "success", title: "Members exported" }),
                  () => push({ tone: "error", title: "Export failed" })
                ),
            }))}
          />
          <DropdownMenu
            label="Import members"
            triggerClassName={toolbarButton}
            trigger={
              <>
                <FileUp className="size-4" aria-hidden /> Import <ChevronDown className="size-4" aria-hidden />
              </>
            }
            items={[
              { id: "csv", label: "Import from CSV", onSelect: () => setDialog("import") },
              { id: "add", label: "Add a single member", onSelect: () => setDialog("add") },
            ]}
          />
          <DropdownMenu
            label="Date range"
            triggerClassName={toolbarButton}
            trigger={
              <>
                <CalendarDays className="size-4" aria-hidden /> {RANGES.find((r) => r.id === range)?.label}
              </>
            }
            items={RANGES.map((r) => ({ id: r.id, label: r.label, onSelect: () => setRange(r.id) }))}
          />
          {!overview && (
            <Button variant="dark" size="lg" className="h-11 px-5" onClick={() => setDialog("add")}>
              Add Member <Plus className="size-4" aria-hidden />
            </Button>
          )}
        </div>
      </div>
      <TabNav items={TABS} ariaLabel="Members sections" />
      {children}
      <AddMemberDialog open={dialog === "add"} onClose={() => setDialog(null)} />
      <ImportMembersDialog open={dialog === "import"} onClose={() => setDialog(null)} />
    </div>
  );
}
