"use client";

import { FileDown, Home } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { errorMessage } from "@/services/core/api-error";
import { innerCircleService } from "@/services/inner-circle.service";
import { useToastStore } from "@/stores/toast-store";
import { useInnerCircleUi } from "../hooks/use-inner-circle";
import type { IcMember } from "../types";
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
  const { meetingOpen, editingMeetingId, setMeetingOpen } = useInnerCircleUi();
  const toast = useToastStore((s) => s.push);
  const stamp = () => new Date().toISOString().slice(0, 10);

  const exportMembers = async () => {
    try {
      const all: IcMember[] = [];
      for (let page = 1; page <= 100; page += 1) {
        const list = await innerCircleService.listMembers({ search: "", status: "all", sort: "name", page, pageSize: 100 });
        all.push(...list.items);
        if (page >= list.totalPages || list.items.length === 0) break;
      }
      const rows = all.map((m) =>
        [m.name, m.username ? `@${m.username}` : "", m.memberId, m.joinedAt.slice(0, 10), m.engagement, m.status, m.circleAdmin ? "yes" : "", m.strikes].map(csvCell).join(",")
      );
      download(`inner-circle-members-${stamp()}.csv`, ["Name,Username,Member ID,Joined,Engagement %,Status,Circle admin,Strikes", ...rows].join("\n"), "text/csv;charset=utf-8");
      toast({ tone: "success", title: "Members exported", description: `${rows.length} members` });
    } catch (e) {
      toast({ tone: "error", title: "Couldn’t export members", description: errorMessage(e) });
    }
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
          <Button variant="outline" leftIcon={<FileDown className="size-4" aria-hidden />} onClick={() => void exportMembers()}>
            Export members
          </Button>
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
