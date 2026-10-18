"use client";

import {
  ArrowLeft,
  Archive,
  MoreHorizontal,
  RotateCcw,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  type DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { formatDayMonthYear } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useSpace, useUpdateSpace } from "../../hooks/use-community";
import type { Space } from "../../type";
import { SpaceStatusBadge } from "../list/space-status-badge";
import { SpaceDangerDialogs } from "./space-danger-dialogs";
import { CreateLiveRoomButton } from "@/app/(dashboard)/community/live/components/create-live-room-button";

function tabsFor(spaceId: string): readonly TabNavItem[] {
  const base = `/community/spaces/${spaceId}`;
  return [
    { label: "Feed", href: base, exact: true },
    { label: "Live Sessions", href: `${base}/live-sessions` },
    { label: "Members", href: `${base}/members` },
    { label: "About & Settings", href: `${base}/settings` },
  ];
}

function SpaceActionsMenu({ space }: { space: Space }) {
  const toast = useToastStore((s) => s.push);
  const update = useUpdateSpace(space.id);
  const [archiving, setArchiving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const items: DropdownMenuItem[] = [
    space.isActive
      ? {
          id: "archive",
          label: "Archive space",
          icon: <Archive className="size-4" aria-hidden />,
          onSelect: () => setArchiving(true),
        }
      : {
          id: "restore",
          label: "Restore space",
          icon: <RotateCcw className="size-4" aria-hidden />,
          onSelect: () =>
            update.mutate(
              { isActive: true },
              {
                onSuccess: () =>
                  toast({ tone: "success", title: "Space restored" }),
              }
            ),
        },
    {
      id: "delete",
      label: "Delete space",
      tone: "danger",
      icon: <Trash2 className="size-4" aria-hidden />,
      onSelect: () => setDeleting(true),
    },
  ];

  return (
    <>
      <DropdownMenu
        label="More space actions"
        triggerClassName="flex size-10 items-center justify-center rounded-lg border border-brand-500 bg-white text-brand-500 hover:bg-brand-50"
        trigger={<MoreHorizontal className="size-5" aria-hidden />}
        items={items}
      />
      <SpaceDangerDialogs
        space={space}
        archiveOpen={archiving}
        deleteOpen={deleting}
        onArchiveClose={() => setArchiving(false)}
        onDeleteClose={() => setDeleting(false)}
      />
    </>
  );
}

export function SpaceHeader({ spaceId }: { spaceId: string }) {
  const { data: space, isPending, isError } = useSpace(spaceId);

  return (
    <div className="space-y-5">
      <Link
        href="/community/spaces/list"
        className="inline-flex items-center gap-2 text-sm text-ink hover:text-brand-500"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to Community
      </Link>

      {isPending ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <Card className="p-10 text-center text-sm text-ink-muted">
          This space doesn’t exist or couldn’t be loaded.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Image
            src={space.coverUrl}
            alt=""
            width={1020}
            height={125}
            priority
            className="h-32 w-full object-cover"
          />
          <div className="bg-brand-50/60 px-5 pt-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-heading text-2xl font-medium">
                    {space.name}
                  </h1>
                  <Badge tone="violet">{space.category.name}</Badge>
                  <SpaceStatusBadge isActive={space.isActive} />
                </div>
                <p className="mt-1.5 max-w-3xl truncate text-sm text-ink-muted">
                  {space.description}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Created {formatDayMonthYear(space.createdAt)} ·{" "}
                  {space.memberCount} members · {space.moderatorCount}{" "}
                  moderators
                </p>
              </div>
              <div className="flex items-center gap-2">
                <CreateLiveRoomButton
                  space={{ id: space.id, name: space.name, category: space.category.name }}
                />
                <LinkButton
                  href={`/community/spaces/${space.id}/settings`}
                  variant="outline-brand"
                >
                  Edit Space
                </LinkButton>
                <SpaceActionsMenu space={space} />
              </div>
            </div>
            <TabNav
              items={tabsFor(spaceId)}
              ariaLabel="Space sections"
              className="mt-5 border-b-0"
            />
          </div>
        </Card>
      )}
    </div>
  );
}
