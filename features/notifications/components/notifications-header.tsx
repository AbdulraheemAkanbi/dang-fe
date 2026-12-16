"use client";

import { ArrowLeft, FileCheck2, Settings } from "lucide-react";
import Link from "next/link";
import { Button, LinkButton } from "@/components/ui/button";
import { errorMessage } from "@/services/core/api-error";
import type { ActivityTab } from "@/services/inbox.service";
import { useToastStore } from "@/stores/toast-store";
import { useMarkAllNotificationsRead } from "../hooks/use-notifications";

const TAB_NAME: Record<ActivityTab, string> = { activity: "", members: " in Members", payments: " in Payments", learning: " in Learning hub", spaces: " in Spaces", events: " in Events" };

/** `tab` = the list's current tab: "Mark all as read" clears just that tab (every area on All). */
export function NotificationsHeader({ backHref, tab = "activity" }: { backHref?: string; tab?: ActivityTab }) {
  const push = useToastStore((s) => s.push);
  const markAll = useMarkAllNotificationsRead();

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-4">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Back to notifications"
            className="mt-1 flex size-8 items-center justify-center rounded-lg text-ink hover:bg-black/5"
          >
            <ArrowLeft className="size-5" />
          </Link>
        )}
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-ink-muted">Stay updated on everything happening in DANG</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          leftIcon={<FileCheck2 className="size-4" aria-hidden />}
          loading={markAll.isPending}
          onClick={() =>
            markAll.mutate(tab, {
              onSuccess: () => push({ tone: "success", title: `Everything${TAB_NAME[tab]} marked as read` }),
              onError: (e) => push({ tone: "error", title: "Couldn't update notifications", description: errorMessage(e) }),
            })
          }
        >
          Mark all as read
        </Button>
        <LinkButton
          href="/notifications/settings"
          variant="outline"
          leftIcon={<Settings className="size-4" aria-hidden />}
        >
          Notifications settings
        </LinkButton>
      </div>
    </div>
  );
}
