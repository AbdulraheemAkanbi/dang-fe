"use client";

import { Ban, Flag, Link2, MessageCircle, Pin, PinOff, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/input";
import { useReportReasons } from "@/features/settings/hooks/use-settings";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { usePinPost, useRemovePost, useWarnAuthor } from "../hooks/use-feed";
import type { FeedPost } from "../types";

type ReasonOption = { value: string; label: string };
/** The API's original codes, used until Settings › Safety's reasons load. */
const FALLBACK: ReasonOption[] = [
  { value: "HARASSMENT", label: "Harassment or bullying" },
  { value: "THREATS", label: "Threats" },
  { value: "SPAM", label: "Spam or self-promotion" },
  { value: "IMPERSONATION", label: "Impersonation" },
  { value: "PRIVACY", label: "Sharing private information" },
  { value: "MISINFORMATION", label: "Misinformation" },
  { value: "OFF_TOPIC", label: "Off topic" },
  { value: "OTHER", label: "Something else" },
];

export const postPath = (p: Pick<FeedPost, "id">) => `/home/posts/${p.id}`;
const first = (name: string) => name.split(" ")[0] ?? name;

export async function copyPostLink(p: FeedPost, toast: ReturnType<typeof useToastStore.getState>["push"]) {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${postPath(p)}`);
    toast({ tone: "success", icon: Link2, title: "Link copied" });
  } catch {
    toast({ tone: "error", title: "Couldn’t copy the link" });
  }
}

type Open = { kind: "remove" | "warn"; post: FeedPost } | null;

/** The "…" menu on a post or reply, and the Remove / Warn dialogs behind it. */
export function usePostActions() {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const reasons = useReportReasons().data;
  const options: ReasonOption[] = reasons?.length ? reasons.filter((r) => r.isActive).map((r) => ({ value: r.id, label: r.label })) : FALLBACK;
  const remove = useRemovePost();
  const warn = useWarnAuthor();
  const pin = usePinPost();
  const [open, setOpen] = useState<Open>(null);
  const [reason, setReason] = useState("");
  const [warnToo, setWarnToo] = useState(false);
  const [message, setMessage] = useState("");
  const close = () => setOpen(null);
  const post = open?.post;
  const kind = post?.parentId ? "reply" : "post";
  const named = Boolean(post && !post.anonymous && !post.author.isDang && post.author.id);

  const start = (k: "remove" | "warn", p: FeedPost) => {
    setReason(options[0]?.value ?? "OTHER");
    setWarnToo(false);
    setMessage("");
    setOpen({ kind: k, post: p });
  };

  const menu = (p: FeedPost, opts: { inThread?: boolean } = {}): DropdownMenuItem[] => {
    const reply = Boolean(p.parentId);
    const canWarn = !p.anonymous && !p.author.isDang && Boolean(p.author.id);
    const items: DropdownMenuItem[] = [];
    if (!opts.inThread) items.push({ id: "thread", label: "Open the thread", icon: <MessageCircle className="size-4" />, onSelect: () => router.push(postPath(p)) });
    if (canWarn) items.push({ id: "author", label: "Open the author", icon: <UserRound className="size-4" />, onSelect: () => router.push(`/members/${p.author.id}`) });
    items.push({ id: "copy", label: reply ? "Copy link to thread" : "Copy link to post", icon: <Link2 className="size-4" />, onSelect: () => copyPostLink(reply ? { ...p, id: p.parentId! } : p, toast) });
    if (!reply)
      items.push({
        id: "pin",
        section: "Feed",
        divider: true,
        label: p.pinned ? "Unpin it" : "Pin to the top of the feed",
        icon: p.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />,
        onSelect: () =>
          pin.mutate(p, {
            onSuccess: () => toast({ tone: "success", icon: Pin, title: p.pinned ? "Unpinned" : "Pinned to the top", description: p.pinned ? undefined : "It replaces the post pinned in that space before." }),
            onError: (e) => toast({ tone: "error", title: "Couldn’t change the pin", description: errorMessage(e) }),
          }),
      });
    if (canWarn) items.push({ id: "warn", section: "Moderation", divider: true, label: "Warn the author", icon: <Flag className="size-4" />, onSelect: () => start("warn", p) });
    if (!p.author.isDang)
      items.push({
        id: "remove",
        section: canWarn ? undefined : "Moderation",
        divider: !canWarn,
        tone: "danger",
        label: reply ? "Remove this reply" : "Remove this post",
        icon: <Ban className="size-4" />,
        onSelect: () => start("remove", p),
      });
    return items;
  };

  const doRemove = () =>
    post &&
    remove.mutate(
      { post, reason, warn: named && warnToo },
      {
        onSuccess: () => {
          close();
          toast({
            tone: "success",
            icon: Ban,
            title: kind === "reply" ? "Reply removed" : "Post removed",
            description: `${named ? `${first(post.author.name)} was told why` : "The author was told why"}${named && warnToo ? " and warned" : ""}. Written to the action log.`,
          });
        },
        onError: (e) => toast({ tone: "error", title: `Couldn’t remove that ${kind}`, description: errorMessage(e) }),
      },
    );

  const doWarn = () =>
    post?.author.id &&
    warn.mutate(
      { memberId: post.author.id, reason, message },
      {
        onSuccess: () => {
          close();
          toast({ tone: "success", icon: Flag, title: `${first(post.author.name)} was warned`, description: "A third warning in 30 days suspends her for 7 days. Written to the action log." });
        },
        onError: (e) => toast({ tone: "error", title: "Couldn’t send the warning", description: errorMessage(e) }),
      },
    );

  const busy = remove.isPending || warn.isPending;
  const removing = open?.kind === "remove";

  const dialogs = (
    <Dialog open={Boolean(open)} onClose={close} label={removing ? `Remove this ${kind}?` : "Warn the author?"} placement="center" dismissible={!busy} className="w-full max-w-[430px] rounded-[28px]">
      {post && (
        <div className="px-8 pb-8 pt-8 text-center">
          <span className={removing ? "mx-auto flex size-[76px] items-center justify-center rounded-full border border-danger/20 bg-danger-soft text-danger" : "mx-auto flex size-[76px] items-center justify-center rounded-full border border-warning/30 bg-warning-soft text-[#b7791f]"}>
            {removing ? <Ban className="size-7" aria-hidden /> : <Flag className="size-7" aria-hidden />}
          </span>
          <h2 className="mt-6 font-heading text-[22px] font-medium text-ink">{removing ? `Remove this ${kind}?` : `Warn ${first(post.author.name)}?`}</h2>
          <p className="mx-auto mt-3 max-w-[330px] text-sm leading-6 text-ink-muted">
            {removing
              ? "It leaves the feed for everyone and the author is told it was removed. This is a moderation action and it is logged against your name."
              : `The ${kind} stays up. She gets a private notice with the reason. A third warning in 30 days suspends her for 7 days.`}
          </p>
          <div className="mt-6 text-left">
            <label htmlFor="feed-reason" className="mb-2 block text-sm text-ink">
              Reason
            </label>
            <Select id="feed-reason" value={reason} onChange={(e) => setReason(e.target.value)} options={options} className="h-12 rounded-xl" />
            {removing && named && (
              <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-surface-page/60 px-4 py-3">
                <span className="text-sm text-ink">Warn her as well</span>
                <Switch checked={warnToo} onChange={(e) => setWarnToo(e.target.checked)} aria-label="Warn her as well" />
              </label>
            )}
            {!removing && (
              <>
                <label htmlFor="feed-warn-message" className="mb-2 mt-4 block text-sm text-ink">
                  What she reads <span className="text-ink-subtle">(optional)</span>
                </label>
                <Textarea id="feed-warn-message" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Please keep replies respectful." />
              </>
            )}
          </div>
          <Button size="lg" variant={removing ? "danger" : "primary"} loading={busy} onClick={removing ? doRemove : doWarn} className="mt-6 h-12 w-full rounded-full shadow-[0_8px_20px_-8px_rgba(180,60,40,0.6)]">
            {removing ? `Remove ${kind}` : "Send the warning"}
          </Button>
          <Button size="lg" variant="outline" disabled={busy} onClick={close} className="mt-3 h-12 w-full rounded-full">
            Cancel
          </Button>
        </div>
      )}
    </Dialog>
  );

  return { menu, dialogs };
}
