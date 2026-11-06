"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TabNav } from "@/components/ui/tab-nav";
import { useToastStore } from "@/stores/toast-store";
import { useCreateQuestion } from "../hooks/use-communications";
import { ComposeDrawer } from "./compose-drawer";
import { useActiveCategoryId } from "./help-centre-screen";
import { useCommsUi } from "./shared";

export function CommunicationsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const toast = useToastStore((s) => s.push);
  const { compose, setCompose, setOpenQuestionId } = useCommsUi();
  const create = useCreateQuestion();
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
            loading={create.isPending}
            disabled={!categoryId}
            leftIcon={<Plus className="size-4" aria-hidden />}
            onClick={() =>
              categoryId &&
              create.mutate(categoryId, {
                onSuccess: (q) => setOpenQuestionId(q.id),
                onError: () => toast({ tone: "error", title: "Couldn’t add a question", description: "Please try again." }),
              })
            }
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
