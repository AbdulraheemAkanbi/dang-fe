"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TabNav } from "@/components/ui/tab-nav";
import { ComposeDrawer } from "./compose-drawer";
import { NEW_QUESTION, useActiveCategoryId } from "./help-centre-screen";
import { useCommsUi } from "./shared";

export function CommunicationsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { compose, setCompose, setOpenQuestionId } = useCommsUi();
  const onHelp = pathname.startsWith("/communications/help");
  const categoryId = useActiveCategoryId(onHelp);
  const onAnnouncements = pathname === "/communications";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[30px] font-medium">Communications</h1>
          <p className="mt-1 text-sm text-ink-muted">Send announcements, answer members and manage the help centre.</p>
        </div>
        {onAnnouncements && (
          <Button variant="dark" size="lg" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => setCompose("new")}>
            New announcement
          </Button>
        )}
        {onHelp && (
          <Button
            variant="dark"
            size="lg"
            disabled={!categoryId}
            leftIcon={<Plus className="size-4" aria-hidden />}
            onClick={() => setOpenQuestionId(NEW_QUESTION)}
          >
            New question
          </Button>
        )}
      </div>
      <TabNav
        ariaLabel="Communications sections"
        items={[
          { label: "Announcements", href: "/communications", exact: true },
          { label: "Support", href: "/communications/support" },
          { label: "Help Centre", href: "/communications/help" },
        ]}
      />
      {children}
      <ComposeDrawer id={compose} onClose={() => setCompose(null)} />
    </div>
  );
}
