"use client";

import { CalendarDays, ChevronDown, FileDown, Home } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { useToastStore } from "@/stores/toast-store";
import { innerCircleService } from "../api/inner-circle.service";
import { useInnerCircleUi } from "../hooks/use-inner-circle";
import type { RangePreset } from "../types";
import { CircleSettingsDrawer } from "./circle-settings-drawer";
import { CreateMeetingDrawer } from "./create-meeting-drawer";
import { StrikesDrawer } from "./strikes-drawer";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/community/inner-circle", exact: true },
  { label: "Conversations", href: "/community/inner-circle/conversations" },
  { label: "Meetings & Sessions", href: "/community/inner-circle/meetings" },
  { label: "Members", href: "/community/inner-circle/members" },
  { label: "Rules", href: "/community/inner-circle/rules" },
];

const RANGE_LABEL: Record<RangePreset, string> = {
  "7d": "last 7 days",
  "30d": "last 30 days",
  "90d": "last 90 days",
};

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const csvCell = (v: string | number) => {
  const t = String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export function InnerCircleShell({ children }: { children: ReactNode }) {
  const { range, setRange, meetingOpen, editingMeetingId, setMeetingOpen } = useInnerCircleUi();
  const toast = useToastStore((s) => s.push);
  const stamp = () => new Date().toISOString().slice(0, 10);

  const exportMembers = async () => {
    const list = await innerCircleService.listMembers({ search: "", status: "all", sort: "name", page: 1, pageSize: 10_000 });
    const rows = list.items.map((m) =>
      [m.name, `@${m.username}`, m.memberId, m.joinedAt.slice(0, 10), m.engagement, m.status].map(csvCell).join(",")
    );
    download(`inner-circle-members-${stamp()}.csv`, ["Name,Username,Member ID,Joined,Engagement %,Status", ...rows].join("\n"), "text/csv;charset=utf-8");
    toast({ tone: "success", title: "Members exported", description: `${rows.length} members` });
  };

  const exportChat = async () => {
    const messages = await innerCircleService.listMessages();
    const lines = messages.map(
      (m) => `[${new Date(m.at).toLocaleString("en-GB", { timeZone: "Africa/Lagos" })}] ${m.author.name}: ${m.body || (m.imageUrl ? "(image)" : "")}${m.attachments.length ? ` [${m.attachments.map((a) => a.label).join(", ")}]` : ""}`
    );
    download(`inner-circle-chat-${stamp()}.txt`, lines.join("\n"), "text/plain;charset=utf-8");
    toast({ tone: "success", title: "Conversation exported", description: `${lines.length} messages` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Inner circle</h1>
          <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
            <Home className="size-3.5" aria-hidden />
            <span aria-hidden>/</span>
            <Link href="/community" className="hover:text-brand-500">Community</Link>
            <span aria-hidden>/</span>
            <span className="text-ink">Inner Circle</span>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu
            label="Export"
            width={220}
            triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
            trigger={
              <>
                <FileDown className="size-4" aria-hidden /> Export <ChevronDown className="size-4 text-ink-muted" aria-hidden />
              </>
            }
            items={[
              { id: "members", label: "Members (CSV)", onSelect: () => void exportMembers() },
              { id: "chat", label: "Conversation (TXT)", onSelect: () => void exportChat() },
            ]}
          />
          <DropdownMenu
            label="Date range"
            width={180}
            triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
            trigger={
              <>
                <CalendarDays className="size-4" aria-hidden /> {RANGE_LABEL[range]}
              </>
            }
            items={(Object.keys(RANGE_LABEL) as RangePreset[]).map((r) => ({
              id: r,
              label: `${RANGE_LABEL[r][0]?.toUpperCase()}${RANGE_LABEL[r].slice(1)}${r === range ? " ✓" : ""}`,
              onSelect: () => setRange(r),
            }))}
          />
        </div>
      </div>
      <TabNav items={TABS} ariaLabel="Inner Circle sections" />
      {children}
      <CreateMeetingDrawer open={meetingOpen} meetingId={editingMeetingId} onClose={() => setMeetingOpen(false)} />
      <CircleSettingsDrawer />
      <StrikesDrawer />
    </div>
  );
}
