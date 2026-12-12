"use client";

import { BookOpen, EyeOff, Mic, Trash2, Video } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { ACCESS_SHORT, GROUP_STYLE, TYPE_LABEL } from "../data/mock";
import {
  useDeleteContent,
  useDuplicateContent,
  usePinContent,
  usePublishContent,
  useAudience,
  useUnpublishContent,
} from "../hooks/use-content";
import type {
  ContentAccess,
  ContentItem,
  ContentStatus,
  ContentType,
  PublishMode,
} from "../types";

const TZ = "Africa/Lagos";

/** "12 Oct 2026, 6:00 PM" */
export function formatWhen(iso: string): string {
  const d = new Date(iso);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: TZ,
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const t = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TZ,
  });
  return `${p.day} ${p.month} ${p.year}, ${t}`;
}

export const TYPE_STYLE: Record<
  ContentType,
  { tile: string; pill: string; Icon: typeof Video }
> = {
  video: {
    tile: "bg-[#d9705a]",
    pill: "bg-[#fdeeea] text-[#d9534a]",
    Icon: Video,
  },
  audio: {
    tile: "bg-[#7b4fe0]",
    pill: "bg-[#f1ecfd] text-[#7b4fe0]",
    Icon: Mic,
  },
  read: {
    tile: "bg-[#3f9a86]",
    pill: "bg-[#e6f4f0] text-[#2f8a74]",
    Icon: BookOpen,
  },
};

export function TypeTile({
  item,
  className,
}: {
  item: Pick<ContentItem, "type" | "coverUrl">;
  className?: string;
}) {
  const s = TYPE_STYLE[item.type];
  if (item.coverUrl)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.coverUrl}
        alt=""
        className={cn(
          "h-12 w-[68px] shrink-0 rounded-lg object-cover",
          className,
        )}
      />
    );
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-12 w-[68px] shrink-0 items-center justify-center rounded-lg text-white",
        s.tile,
        className,
      )}
    >
      <s.Icon className="size-5" />
    </span>
  );
}

export function TypePill({ type }: { type: ContentType }) {
  const s = TYPE_STYLE[type];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px]",
        s.pill,
      )}
    >
      <s.Icon className="size-3.5" aria-hidden />
      {TYPE_LABEL[type]}
    </span>
  );
}

export function AccessCell({ access }: { access: ContentAccess }) {
  if (access === "everyone")
    return <span className="text-ink-muted">Everyone</span>;
  return (
    <Badge tone="violet" className="whitespace-nowrap px-2.5 py-1 text-[13px] font-medium">
      {ACCESS_SHORT[access]}
    </Badge>
  );
}

export function GroupPill({ group }: { group: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-md px-2.5 py-1 text-[13px]", GROUP_STYLE[group] ?? "bg-surface-page text-ink-muted")}>
      {group}
    </span>
  );
}

const STATUS: Record<
  ContentStatus,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  published: { label: "Published", tone: "success" },
  scheduled: { label: "Scheduled", tone: "warning" },
  draft: { label: "Draft", tone: "neutral" },
};

export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  const s = STATUS[status];
  return (
    <Badge tone={s.tone} className="px-2.5 py-1 text-[13px]">
      {s.label}
    </Badge>
  );
}

/** "VIDEO • 8 min watch" */
export function Kicker({
  item,
}: {
  item: Pick<ContentItem, "type" | "durationLabel">;
}) {
  return (
    <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
      {TYPE_LABEL[item.type]}
      {item.durationLabel && (
        <span className="font-normal normal-case text-ink-subtle">
          {" "}
          • {item.durationLabel}
        </span>
      )}
    </p>
  );
}

const ZONE_PHRASE: Record<ContentItem["timezone"], string> = {
  local: "each member’s local time",
  wat: "WAT for all members",
  lagos: "WAT, Lagos only",
  london: "GMT, London only",
};

/** "28 Oct at 6:00 AM, each member’s local time" */
export function scheduleSummary(
  iso: string,
  tz: ContentItem["timezone"],
): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: TZ,
  });
  const t = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TZ,
  });
  return `${day} at ${t}, ${ZONE_PHRASE[tz]}`;
}

/* ---------------- Confirm dialog in the content style (icon tile, two buttons) ---------------- */

export function ContentConfirm({
  open,
  icon,
  iconClassName,
  title,
  children,
  cancelLabel,
  confirmLabel,
  confirmClassName,
  loading,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  icon: ReactNode;
  iconClassName: string;
  title: string;
  children: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  confirmClassName?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={title}
      placement="center"
      dismissible={!loading}
      className="w-full max-w-[540px]"
    >
      <div className="relative p-7">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5"
        >
          <span aria-hidden className="text-xl leading-none">
            ×
          </span>
        </button>
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-xl",
            iconClassName,
          )}
        >
          {icon}
        </span>
        <h2 className="mt-5 font-heading text-[22px] font-medium">{title}</h2>
        <div className="mt-2 text-sm leading-6 text-ink-muted">{children}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button
            variant="outline"
            size="lg"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            size="lg"
            loading={loading}
            onClick={onConfirm}
            className={confirmClassName}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* ---------------- Actions shared by the list, performance drawer and editor ---------------- */

export function useContentActions() {
  const toast = useToastStore((s) => s.push);
  const publish = usePublishContent();
  const audience = useAudience();
  const unpublish = useUnpublishContent();
  const pin = usePinContent();
  const duplicate = useDuplicateContent();
  const remove = useDeleteContent();
  const [unpublishing, setUnpublishing] = useState<ContentItem | null>(null);
  const [deleting, setDeleting] = useState<ContentItem | null>(null);
  const fail = (title: string) =>
    toast({ tone: "error", title, description: "Please try again." });

  /** Resolves true when published/scheduled. Uses mutateAsync so callers may navigate away. */
  const doPublish = async (
    item: ContentItem,
    mode: PublishMode,
  ): Promise<boolean> => {
    try {
      const saved = await publish.mutateAsync({ id: item.id, mode });
      if (mode.when === "now")
        toast({
          tone: "success",
          title: "Published",
          description: saved.push
            ? `Live on Dang Hub, push sent to ${audience[saved.access].toLocaleString("en-NG")} members`
            : "Live on Dang Hub",
        });
      else
        toast({
          tone: "warning",
          title: "Scheduled",
          description: `Goes out ${scheduleSummary(mode.at, saved.timezone)}`,
          action: {
            label: "Undo",
            // The toast can outlive the screen that scheduled it, so don't rely on mutate callbacks.
            onClick: () =>
              void unpublish
                .mutateAsync(saved.id)
                .then(() =>
                  toast({
                    tone: "info",
                    title: "Schedule cancelled",
                    description: `${saved.title} is back in drafts.`,
                  }),
                )
                .catch(() => fail("Couldn’t cancel the schedule")),
          },
        });
      return true;
    } catch (e) {
      fail(
        e instanceof Error && e.message.includes("future")
          ? e.message
          : "Couldn’t publish",
      );
      return false;
    }
  };

  const dialogs = (
    <>
      <ContentConfirm
        open={unpublishing !== null}
        icon={<EyeOff className="size-6" aria-hidden />}
        iconClassName="bg-[#f7e8dc] text-[#b5652b]"
        title="Unpublish this content?"
        cancelLabel="Keep it live"
        confirmLabel="Move to drafts"
        loading={unpublish.isPending}
        onCancel={() => setUnpublishing(null)}
        onConfirm={() =>
          unpublishing &&
          unpublish.mutate(unpublishing.id, {
            onSuccess: () => {
              toast({
                tone: "success",
                title: "Moved to drafts",
                description: unpublishing.title,
              });
              setUnpublishing(null);
            },
            onError: () => fail("Couldn’t unpublish"),
          })
        }
      >
        It disappears from Dang Hub and members who saved it lose access. Views
        and replies are kept, and it goes back to drafts so you can publish it
        again later.
      </ContentConfirm>
      <ContentConfirm
        open={deleting !== null}
        icon={<Trash2 className="size-6" aria-hidden />}
        iconClassName="bg-danger-soft text-danger"
        title="Delete this content?"
        cancelLabel="Cancel"
        confirmLabel="Delete content"
        confirmClassName="bg-danger hover:bg-danger/90"
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast({
                tone: "success",
                title: "Content deleted",
                description: deleting.title,
              });
              setDeleting(null);
            },
            onError: () => fail("Couldn’t delete"),
          })
        }
      >
        <span className="text-ink">{deleting?.title}</span> is removed
        permanently, along with its views and replies. This cannot be undone.
      </ContentConfirm>
    </>
  );

  return {
    publish: doPublish,
    publishing: publish.isPending,
    askUnpublish: setUnpublishing,
    askDelete: setDeleting,
    togglePin: (item: ContentItem) =>
      pin.mutate(
        { id: item.id, pinned: !item.pinned },
        {
          onSuccess: () =>
            toast({
              tone: "success",
              title: item.pinned
                ? "Unpinned from Dang Hub"
                : "Pinned to the top of Dang Hub",
            }),
          onError: () => fail("Couldn’t update the pin"),
        },
      ),
    duplicate: (item: ContentItem, onDone?: (copy: ContentItem) => void) =>
      duplicate.mutate(item.id, {
        onSuccess: (copy) => {
          toast({
            tone: "success",
            title: "Duplicated",
            description: `${copy.title} saved as a draft.`,
          });
          onDone?.(copy);
        },
        onError: () => fail("Couldn’t duplicate"),
      }),
    dialogs,
  };
}
