"use client";

import { Award, BadgeCheck, Bookmark, Heart, MessageCircle, MoreHorizontal, Pin, Repeat2, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { RichPostBody } from "@/features/community/components/detail/post-composer";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useLikePost, useRepost, useSavePost, useUndoRepost } from "../hooks/use-feed";
import type { FeedPost } from "../types";
import { copyPostLink, postPath } from "./post-actions";

const TZ = "Africa/Lagos";
export const fmt = (n: number) => n.toLocaleString("en-NG");

/** "now", "4m", "2h", "3d", then "12 Dec". */
export function ago(iso: string, now: number) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)}d`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ }).format(new Date(iso));
}

/** "Today at 09:14" / "12 Dec at 09:14". */
export function stamp(iso: string, now: number) {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(x);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(d);
  const when = day(d) === day(new Date(now)) ? "Today" : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ }).format(d);
  return `${when} at ${time}`;
}

const HIGH_TIERS = new Set(["LEADER", "INNER_CIRCLE"]);

/** Avatar, name with badges, and the "@handle · 4m" line. */
export function PostByline({ post, now, sub, size = "md", menu }: { post: FeedPost; now: number; sub?: ReactNode; size?: "md" | "sm"; menu?: ReactNode }) {
  const a = post.author;
  const avatar = post.anonymous ? (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-heading font-medium text-brand-500", size === "md" ? "size-[42px] text-lg" : "size-8")}>?</span>
  ) : a.isDang ? (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-brand-500 font-heading font-semibold text-white", size === "md" ? "size-[42px] text-lg" : "size-8 text-sm")}>D</span>
  ) : (
    <Avatar name={a.name} src={a.avatarUrl} className={size === "md" ? "size-[42px]" : "size-8"} />
  );
  const line = sub ?? (post.anonymous ? `Posted to ${post.space?.name ?? "the community"} · ${ago(post.createdAt, now)}` : `${a.handle ? `@${a.handle} · ` : ""}${ago(post.createdAt, now)}`);
  return (
    <div className="flex items-start gap-3">
      {avatar}
      <div className="min-w-0 flex-1">
        <p className={cn("flex items-center gap-1.5 font-medium", size === "md" ? "text-[15px]" : "text-sm", post.anonymous ? "text-brand-500" : "text-ink")}>
          <span className="truncate">{a.name}</span>
          {a.tier && HIGH_TIERS.has(a.tier) && <Award className="size-3.5 shrink-0 text-[#d9a240]" aria-label={a.tier === "INNER_CIRCLE" ? "Inner Circle" : "DANG Leader"} />}
          {a.verified && <BadgeCheck className="size-4 shrink-0 text-brand-500" aria-label={a.badge === "ADMIN" ? "DANG team" : "Verified"} />}
          {post.pinned && <Pin className="ml-1 size-3.5 shrink-0 text-ink-subtle" aria-label="Pinned" />}
        </p>
        <p className="truncate text-xs text-ink-muted">{line}</p>
      </div>
      {menu}
    </div>
  );
}

export function PostMenu({ post, items }: { post: FeedPost; items: DropdownMenuItem[] }) {
  return (
    <DropdownMenu
      label={`Actions for ${post.anonymous ? "this anonymous post" : `${post.author.name}’s post`}`}
      width={236}
      items={items}
      trigger={<MoreHorizontal className="size-5" aria-hidden />}
      triggerClassName="-mr-1 rounded-full p-1 text-ink-muted hover:bg-black/5"
    />
  );
}

/** Hashtags not already written in the body, as chips. */
function Tags({ post }: { post: FeedPost }) {
  const tags = post.hashtags.filter((t) => !new RegExp(`#${t}\\b`, "i").test(post.body));
  if (!tags.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {tags.map((t) => (
        <span key={t} className="rounded-full border border-brand-100 bg-brand-50/60 px-3 py-1 text-xs font-medium text-brand-500">
          #{t}
        </span>
      ))}
    </div>
  );
}

function Media({ post }: { post: FeedPost }) {
  if (!post.media.length) return null;
  const many = post.media.length > 1;
  return (
    <div className={cn("mt-3 grid gap-2 overflow-hidden rounded-2xl", many && "grid-cols-2")}>
      {post.media.map((m, i) =>
        m.kind === "video" ? (
          <video key={m.url} src={m.url} controls className={cn("w-full bg-black object-cover", many ? "aspect-square" : "max-h-[420px]")} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={m.url} src={m.url} alt={`Photo ${i + 1}`} className={cn("w-full bg-surface-page object-cover", many ? "aspect-square" : "max-h-[420px]")} />
        ),
      )}
    </div>
  );
}

function Count({ icon, n, label, active, onClick, className }: { icon: ReactNode; n?: number; label: string; active?: boolean; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn("flex items-center gap-1.5 rounded-full py-1 text-sm text-ink-muted transition-colors hover:text-brand-500", active && "text-brand-500", className)}
    >
      {icon}
      {n !== undefined && <span>{fmt(n)}</span>}
    </button>
  );
}

/** Like, repost and save as the signed-in account; reports errors as toasts. */
export function usePostButtons() {
  const toast = useToastStore((s) => s.push);
  const like = useLikePost();
  const save = useSavePost();
  const repost = useRepost();
  const undo = useUndoRepost();
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e) });
  return {
    like: (p: FeedPost) => like.mutate(p, { onError: fail("Couldn’t like that") }),
    save: (p: FeedPost) =>
      save.mutate(p, { onSuccess: () => toast({ tone: "success", icon: Bookmark, title: p.saved ? "Removed from your saved posts" : "Saved" }), onError: fail("Couldn’t save that") }),
    repost: (p: FeedPost) => {
      if (p.reposted) return toast({ tone: "info", icon: Repeat2, title: "You’ve reposted this already" });
      repost.mutate(p, {
        onSuccess: (repostId) =>
          toast({
            tone: "success",
            icon: Repeat2,
            title: "Reposted to your profile",
            action: repostId ? { label: "Undo", onClick: () => undo.mutate({ post: p, repostId }, { onError: fail("Couldn’t take the repost back") }) } : undefined,
          }),
        onError: fail("Couldn’t repost that"),
      });
    },
    share: (p: FeedPost) => copyPostLink(p, toast),
  };
}

const HUB_LABEL: Record<string, string> = { ARTICLE: "Read", VIDEO: "Video", AUDIO: "Audio" };

/** A Dang Hub piece: cover, type, title. Opens on the Content page. */
function HubPiece({ post }: { post: FeedPost }) {
  if (!post.hub) return null;
  return (
    <Link href={`/content/${post.id}`} className="mb-3 block overflow-hidden rounded-2xl border border-line hover:border-brand-200">
      {post.hub.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.hub.coverUrl} alt="" className="aspect-[2/1] w-full bg-surface-page object-cover" />
      )}
      <span className="block px-4 py-3">
        <span className="text-[11px] font-medium uppercase tracking-wide text-brand-500">Dang Hub · {HUB_LABEL[post.hub.type] ?? post.hub.type.toLowerCase()}</span>
        <span className="mt-0.5 block font-heading text-[17px] font-medium text-ink">{post.hub.title}</span>
      </span>
    </Link>
  );
}

/** A post in the feed. */
export function PostCard({ post, now, menu }: { post: FeedPost; now: number; menu: DropdownMenuItem[] }) {
  const router = useRouter();
  const b = usePostButtons();
  const open = () => router.push(postPath(post));
  const others = post.replies - post.repliers.slice(0, 2).length;
  return (
    <article className="flex min-h-[288px] flex-col rounded-[20px] bg-white px-[18px] pb-4 pt-[18px] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <PostByline post={post} now={now} menu={<PostMenu post={post} items={menu} />} />
      <div className="mt-4">
        <HubPiece post={post} />
        <div role="link" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === "Enter" && open()} className="cursor-pointer">
          <RichPostBody text={post.body} className={cn("text-[15px] leading-[23px] text-ink", post.hub ? "line-clamp-3 text-ink-muted" : "line-clamp-[10]")} />
        </div>
      </div>
      <Tags post={post} />
      <Media post={post} />
      <div className="min-h-4 flex-1" />
      <div className="flex items-center gap-6 border-t border-line pt-3">
        <Count icon={<Heart className={cn("size-[18px]", post.liked && "fill-current")} />} n={post.likes} label={post.liked ? "Unlike" : "Like"} active={post.liked} onClick={() => b.like(post)} />
        <Count icon={<MessageCircle className="size-[18px]" />} n={post.replies} label="Replies" onClick={open} />
        <Count icon={<Repeat2 className="size-[18px]" />} n={post.reposts} label="Repost" active={post.reposted} onClick={() => b.repost(post)} />
        <span className="flex-1" />
        <Count icon={<Bookmark className={cn("size-[18px]", post.saved && "fill-current")} />} label={post.saved ? "Unsave" : "Save"} active={post.saved} onClick={() => b.save(post)} />
        <Count icon={<Send className="size-[18px]" />} label="Copy link" onClick={() => b.share(post)} />
      </div>
      {post.repliers.length > 0 && (
        <Link href={postPath(post)} className="mt-3 flex items-center gap-2 text-xs text-ink-muted hover:text-ink">
          <span className="flex -space-x-2">
            {post.repliers.slice(0, 3).map((r, i) => (
              <Avatar key={i} name={r.name} src={r.avatarUrl} className="size-6 ring-2 ring-white" />
            ))}
          </span>
          {post.repliers.slice(0, 2).map((r) => r.name.split(" ")[0]).join(", ")}
          {others > 0 ? ` and ${others} other${others === 1 ? "" : "s"}` : ""} replied
        </Link>
      )}
    </article>
  );
}

/** The opened post on the thread page: stats line and a labelled action row. */
export function PostFull({ post, now, menu, onReply }: { post: FeedPost; now: number; menu: DropdownMenuItem[]; onReply: () => void }) {
  const b = usePostButtons();
  const sub = `${post.anonymous ? `Posted to ${post.space?.name ?? "the community"}` : post.author.handle ? `@${post.author.handle}` : "DANG"} · ${stamp(post.createdAt, now)}${post.views ? ` · ${fmt(post.views)} views` : ""}`;
  const stats: [number, string][] = [
    [post.likes, "Likes"],
    [post.replies, "Replies"],
    [post.reposts, "Reposts"],
    [post.saves, "Saves"],
  ];
  const action = "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm text-ink hover:bg-surface-page";
  return (
    <article className="rounded-[20px] bg-white px-[18px] pb-3 pt-[18px] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <PostByline post={post} now={now} sub={sub} menu={<PostMenu post={post} items={menu} />} />
      {post.hub && (
        <div className="mt-4">
          <HubPiece post={post} />
        </div>
      )}
      <RichPostBody text={post.body} className="mt-4 text-[17px] leading-[27px] text-ink" />
      <Tags post={post} />
      <Media post={post} />
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
        {stats.map(([n, l]) => (
          <span key={l}>
            <b className="font-semibold text-ink">{fmt(n)}</b> {l}
          </span>
        ))}
      </p>
      <div className="mt-3 flex border-t border-line pt-2">
        <button type="button" className={cn(action, post.liked && "text-brand-500")} aria-pressed={post.liked} onClick={() => b.like(post)}>
          <Heart className={cn("size-4", post.liked && "fill-current")} aria-hidden /> Like
        </button>
        <button type="button" className={action} onClick={onReply}>
          <MessageCircle className="size-4" aria-hidden /> Reply
        </button>
        <button type="button" className={cn(action, post.reposted && "text-brand-500")} onClick={() => b.repost(post)}>
          <Repeat2 className="size-4" aria-hidden /> Repost
        </button>
        <button type="button" className={action} onClick={() => b.share(post)}>
          <Send className="size-4" aria-hidden /> Share
        </button>
      </div>
    </article>
  );
}

/** A reply under the opened post. Reported ones are tinted with a REPORTED tag. */
export function ReplyCard({ reply, now, menu, onReply }: { reply: FeedPost; now: number; menu: DropdownMenuItem[]; onReply: () => void }) {
  const b = usePostButtons();
  const reported = reply.reportCount > 0;
  return (
    <article className={cn("rounded-[16px] px-4 py-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]", reported ? "bg-[#fbf3e0]" : "bg-white")}>
      <PostByline
        post={reply}
        now={now}
        size="sm"
        menu={
          <span className="flex items-center gap-2">
            {reported && (
              <span className="rounded border border-[#e7c77a] bg-[#fdf6e3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#a8751b]">
                Reported{reply.reportCount > 1 ? ` ×${reply.reportCount}` : ""}
              </span>
            )}
            <PostMenu post={reply} items={menu} />
          </span>
        }
      />
      <RichPostBody text={reply.body} className="mt-2 text-sm text-ink" />
      <Media post={reply} />
      <div className="mt-2 flex items-center gap-5">
        <Count icon={<Heart className={cn("size-3.5", reply.liked && "fill-current")} />} n={reply.likes} label={reply.liked ? "Unlike" : "Like"} active={reply.liked} onClick={() => b.like(reply)} className="text-xs" />
        <button type="button" onClick={onReply} className="text-xs text-ink-muted hover:text-brand-500">
          Reply{reply.replies ? ` · ${reply.replies}` : ""}
        </button>
      </div>
    </article>
  );
}
