"use client";

import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Eye,
  Flag,
  ImageIcon,
  MessageCircle,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Reply as ReplyIcon,
  ShieldCheck,
  Smile,
  ThumbsUp,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useNow } from "@/features/reminders/hooks/use-starting-soon";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { ACCESS_ORDER, ACCESS_SHORT, FOUNDER_AVATAR, FOUNDER_NAME } from "../data/mock";
import { useContentInsights, useContentItem, usePinReply, usePostReply, useReplies, useRespondToReply } from "../hooks/use-content";
import type { ContentAccess, ContentItem, Reply, ReplySort } from "../types";
import { PreviewDialog } from "./preview-dialog";
import { useReplyActions } from "./reply-dialogs";
import { formatWhen, GroupPill, scheduleSummary, TypePill, TypeTile } from "./shared";

const MIN = 60_000;
const FIRST_REPLIES = 5;
const MORE_REPLIES = 50;
const EMOJI = ["❤️", "🙏", "👏", "😊", "😂", "🥹", "💜", "🔥"];

const fmt = (n: number) => n.toLocaleString("en-NG");
const signed = (n: number, suffix = "") => `${n >= 0 ? "+" : ""}${n}${suffix}`;
const first = (name: string) => name.split(" ")[0] ?? name;
const paragraphs = (html: string) =>
  html
    .split(/<\/p>|<br\s*\/?>/i)
    .map((p) => p.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);

/** "Just now", "12 min ago", "1 hr ago", "3 days ago", then the date. */
function ago(iso: string, now: number) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / MIN));
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? "hr" : "hrs"} ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} ${d === 1 ? "day" : "days"} ago`;
  return formatWhen(iso).split(",")[0]!;
}

const TIER_TAG: Partial<Record<ContentAccess, string>> = {
  boss: "bg-brand-50 text-brand-500",
  leader: "bg-[#f1ebfd] text-[#7b4fe0]",
  inner: "bg-[#fdf3e3] text-[#b7791f]",
};

function Tag({ children, className }: { children: ReactNode; className: string }) {
  return <span className={cn("rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", className)}>{children}</span>;
}

function TierTag({ tier }: { tier?: ContentAccess }) {
  if (!tier || !TIER_TAG[tier]) return null;
  return <Tag className={TIER_TAG[tier]!}>{ACCESS_SHORT[tier]}</Tag>;
}

function Panel({ title, aside, children, className }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <h2 className="flex items-center gap-2.5 text-[17px] font-medium text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </Card>
  );
}

/* ---------------- Replying ---------------- */

function InlineComposer({ name, sending, onCancel, onSend }: { name: string; sending: boolean; onCancel: () => void; onSend: (body: string) => void }) {
  const [body, setBody] = useState("");
  return (
    <form
      className="mt-3 rounded-lg border border-line bg-white p-3 focus-within:border-brand-400"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim()) onSend(body);
      }}
    >
      <label className="sr-only" htmlFor={`respond-${name}`}>
        Reply to {name} as DANG
      </label>
      <textarea
        id={`respond-${name}`}
        autoFocus
        rows={2}
        value={body}
        placeholder={`Reply to ${first(name)} as DANG`}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && body.trim()) onSend(body);
          if (e.key === "Escape") onCancel();
        }}
        className="block w-full resize-none bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-[11px] text-ink-subtle">Members see this from {FOUNDER_NAME}. ⌘ Enter to send.</span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" loading={sending} disabled={!body.trim()}>
            Post reply
          </Button>
        </div>
      </div>
    </form>
  );
}

/** "Reply as DANG" card: a reply straight under the piece, with an optional image. */
function ReplyBox({ item }: { item: ContentItem }) {
  const toast = useToastStore((s) => s.push);
  const post = usePostReply();
  const [body, setBody] = useState("");
  const [image, setImage] = useState<{ url: string; name: string } | null>(null);
  const [emoji, setEmoji] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!emoji) return;
    const away = (e: PointerEvent) => !emojiRef.current?.contains(e.target as Node) && setEmoji(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [emoji]);

  const insert = (e: string) => {
    const el = textRef.current;
    const at = el?.selectionStart ?? body.length;
    setBody(body.slice(0, at) + e + body.slice(el?.selectionEnd ?? at));
    setEmoji(false);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + e.length, at + e.length);
    });
  };

  const send = () =>
    post.mutate(
      { contentId: item.id, body, imageUrl: image?.url },
      {
        onSuccess: () => {
          setBody("");
          setImage(null);
          toast({ tone: "success", icon: ReplyIcon, title: "Reply posted", description: `It sits under ${item.title} from ${FOUNDER_NAME}.` });
        },
        onError: (e) => toast({ tone: "error", title: "Couldn’t post that", description: e instanceof Error ? e.message : "Please try again." }),
      }
    );

  return (
    <Panel title="Reply as DANG">
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor="dang-reply" className="sr-only">
          Write a reply under this piece
        </label>
        <div className="rounded-xl border border-line focus-within:border-brand-400">
          <textarea
            ref={textRef}
            id="dang-reply"
            rows={4}
            value={body}
            placeholder="Write a reply under this piece…"
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && (body.trim() || image)) send();
            }}
            className="block w-full resize-none rounded-xl bg-transparent px-4 py-3 text-sm text-ink outline-none placeholder:text-ink-subtle"
          />
          {image && (
            <div className="relative mx-3 mb-3 inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={image.name} className="h-20 rounded-lg object-cover" />
              <button type="button" onClick={() => setImage(null)} aria-label="Remove the image" className="absolute -right-2 -top-2 rounded-full bg-ink p-0.5 text-white">
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="relative flex items-center gap-1" ref={emojiRef}>
            <button type="button" onClick={() => fileRef.current?.click()} aria-label="Add an image" className="rounded-md p-1.5 text-ink-muted hover:bg-black/5 hover:text-ink">
              <ImageIcon className="size-5" aria-hidden />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > 5 * 1024 * 1024) return toast({ tone: "error", title: "That image is too big", description: "Pick one under 5 MB." });
                setImage({ url: URL.createObjectURL(f), name: f.name });
              }}
            />
            <button type="button" onClick={() => setEmoji(!emoji)} aria-label="Add an emoji" aria-expanded={emoji} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5 hover:text-ink">
              <Smile className="size-5" aria-hidden />
            </button>
            {emoji && (
              <div role="group" aria-label="Emoji" className="absolute left-0 top-full z-20 mt-1 flex gap-0.5 rounded-xl border border-line bg-white p-1.5 shadow-lg">
                {EMOJI.map((e) => (
                  <button key={e} type="button" onClick={() => insert(e)} className="rounded-md px-1.5 py-1 text-lg hover:bg-surface-page">
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button type="submit" size="lg" loading={post.isPending} disabled={!body.trim() && !image}>
            Reply
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/* ---------------- One reply ---------------- */

function ReplyRow({ reply, now, actions }: { reply: Reply; now: number; actions: ReturnType<typeof useReplyActions> }) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const respond = useRespondToReply();
  const pin = usePinReply();
  const [replying, setReplying] = useState(false);
  const [open, setOpen] = useState(false);
  const dang = reply.author.id === "dang";
  const profile = `/members/${reply.author.id}`;
  const icon = (I: typeof Eye) => <I className="size-4" aria-hidden />;

  const items: DropdownMenuItem[] = [
    { id: "reply", label: "Reply as DANG", icon: icon(MessageCircle), onSelect: () => setReplying(true) },
    {
      id: "pin",
      label: reply.pinned ? "Unpin this reply" : "Pin this reply",
      icon: icon(reply.pinned ? PinOff : Pin),
      onSelect: () =>
        pin.mutate(
          { id: reply.id, pinned: !reply.pinned },
          { onSuccess: () => toast({ tone: "success", title: reply.pinned ? "Reply unpinned" : "Pinned to the top of the replies" }) }
        ),
    },
    ...(dang ? [] : [{ id: "member", label: "Open the member", icon: icon(UserRound), onSelect: () => router.push(profile) }]),
    ...(dang
      ? []
      : [
          ...(reply.reported ? [{ id: "report", label: "Open the report", section: "Moderation", divider: true, icon: icon(ShieldCheck), onSelect: () => actions.start.report(reply) }] : []),
          { id: "warn", label: "Warn the member", ...(reply.reported ? {} : { section: "Moderation", divider: true }), icon: icon(Flag), onSelect: () => actions.start.warn(reply) },
        ]),
    { id: "remove", label: "Remove this reply", tone: "danger", divider: dang, icon: icon(Trash2), onSelect: () => actions.start.remove(reply) },
  ];

  return (
    <li id={`reply-${reply.id}`} className={cn("px-6 py-5", reply.reported && "bg-[#fffaeb]")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {dang ? (
            <Avatar name={FOUNDER_NAME} src={FOUNDER_AVATAR} className="size-10" />
          ) : (
            <Link href={profile} className="shrink-0" aria-label={`${reply.author.name}’s profile`}>
              <Avatar name={reply.author.name} src={reply.author.avatarUrl} className="size-10" />
            </Link>
          )}
          <div>
            <p className="flex flex-wrap items-center gap-2">
              {dang ? (
                <span className="text-[15px] font-medium text-ink">{FOUNDER_NAME}</span>
              ) : (
                <Link href={profile} className="text-[15px] font-medium text-ink hover:underline">
                  {reply.author.name}
                </Link>
              )}
              {dang ? <Tag className="bg-brand-50 text-brand-500">DANG</Tag> : <TierTag tier={reply.author.tier} />}
              {reply.pinned && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-500">
                  <Pin className="size-3 fill-current" aria-hidden /> Pinned
                </span>
              )}
            </p>
            <p className="text-[13px] text-ink-subtle">{ago(reply.createdAt, now)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {reply.reported && (
            <Tag className="bg-warning-soft py-1 text-[#b7791f]">
              <span title={reply.reportReason ? `Reported for ${reply.reportReason.toLowerCase()}` : undefined}>Reported</span>
            </Tag>
          )}
          <DropdownMenu
            label={`Actions for ${reply.author.name}’s reply`}
            width={260}
            triggerClassName="rounded-md p-1.5 text-ink-muted hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={items}
          />
        </div>
      </div>
      {reply.body && <p className="mt-3 whitespace-pre-line text-[15px] leading-6 text-ink">{reply.body}</p>}
      {reply.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={reply.imageUrl} alt="" className="mt-3 max-h-56 rounded-lg object-cover" />
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <ThumbsUp className="size-4" aria-hidden />
          <span className="sr-only">Likes:</span> {reply.likes}
        </span>
        {reply.responses.length > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline">
            {open ? "Hide" : ""} {reply.responses.length} {reply.responses.length === 1 ? "reply" : "replies"}
            {open ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
          </button>
        )}
        <span className="ml-auto flex items-center gap-6">
          {!dang && (
            <button type="button" onClick={() => setReplying(true)} className="font-medium text-brand-500 hover:underline">
              Reply as DANG
            </button>
          )}
          <button type="button" onClick={() => actions.start.remove(reply)} className={cn("font-medium hover:underline", reply.reported ? "text-danger" : "text-ink-muted")}>
            Remove
          </button>
        </span>
      </div>

      {open && reply.responses.length > 0 && (
        <ul className="mt-4 space-y-3">
          {reply.responses.map((r) => {
            const fromDang = r.author.id === "dang";
            return (
              <li key={r.id} className="rounded-xl bg-surface-page px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.author.name} src={fromDang ? FOUNDER_AVATAR : r.author.avatarUrl} className="size-8" />
                    <div>
                      <p className="flex items-center gap-2 text-sm font-medium text-ink">
                        {r.author.name}
                        {fromDang ? <Tag className="bg-brand-50 text-brand-500">DANG</Tag> : <TierTag tier={r.author.tier} />}
                      </p>
                      <p className="text-xs text-ink-subtle">{ago(r.createdAt, now)}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => actions.start.remove(r)} className="text-xs font-medium text-ink-muted hover:text-danger hover:underline">
                    Remove
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink">{r.body}</p>
              </li>
            );
          })}
        </ul>
      )}

      {replying && (
        <InlineComposer
          name={reply.author.name}
          sending={respond.isPending}
          onCancel={() => setReplying(false)}
          onSend={(body) =>
            respond.mutate(
              { replyId: reply.id, body },
              {
                onSuccess: () => {
                  setReplying(false);
                  setOpen(true);
                  toast({ tone: "success", icon: ReplyIcon, title: "Reply posted", description: `${first(reply.author.name)} gets a notification.` });
                },
                onError: (e) => toast({ tone: "error", title: "Couldn’t post that", description: e instanceof Error ? e.message : "Please try again." }),
              }
            )
          }
        />
      )}
    </li>
  );
}

/* ---------------- The page ---------------- */

const SORT_LABEL: Record<ReplySort, string> = { newest: "Newest first", oldest: "Oldest first", liked: "Most liked" };

export function ContentDetailScreen({ id }: { id: string }) {
  const now = useNow(30_000);
  const { data: item, isPending, isError } = useContentItem(id);
  const live = item?.status === "published";
  const { data: insights } = useContentInsights(id, live);
  const [limit, setLimit] = useState(FIRST_REPLIES);
  const [sort, setSort] = useState<ReplySort>("newest");
  const { data: replies, isPending: repliesPending, isFetching } = useReplies(id, limit, sort, live);
  const actions = useReplyActions();
  const [preview, setPreview] = useState(false);
  const [full, setFull] = useState(false);

  const back = (
    <Link href="/content" className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-brand-500">
      <ArrowLeft className="size-4" aria-hidden /> Content library
    </Link>
  );

  if (isError)
    return (
      <div className="space-y-4">
        {back}
        <Card className="p-10 text-center text-sm text-ink-muted">This piece doesn’t exist any more.</Card>
      </div>
    );
  if (isPending || !item)
    return (
      <div className="space-y-6">
        {back}
        <Skeleton className="h-14 w-1/2" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-card" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-card" />
      </div>
    );

  const body = paragraphs(item.type === "read" ? item.article : item.description);
  const intro = body[0] ?? "";
  const left = (replies?.total ?? 0) - (replies?.items.length ?? 0);
  const tiers = replies ? [...ACCESS_ORDER].sort((a, b) => replies.byTier[b] - replies.byTier[a]) : [];
  const flagged = replies?.flagged ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {back}
          <h1 className="mt-4 font-heading text-[30px] font-medium leading-tight">{item.title}</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {live && item.publishAt
              ? `Published ${formatWhen(item.publishAt)}`
              : item.status === "scheduled" && item.publishAt
                ? `Scheduled for ${scheduleSummary(item.publishAt, item.timezone)}`
                : "Draft, not published"}
            {item.durationLabel && <span className="before:mx-2 before:content-['•']">{item.durationLabel}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton href={`/content/${item.id}/edit`} variant="outline" size="lg" leftIcon={<Pencil className="size-4" aria-hidden />}>
            Edit content
          </LinkButton>
          <Button variant="dark" size="lg" leftIcon={<Eye className="size-4" aria-hidden />} onClick={() => setPreview(true)}>
            View as a member
          </Button>
        </div>
      </div>

      {live && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Views" value={fmt(item.views)} icon={Eye} tone="brand" loading={!insights} trend={{ changePercent: insights?.viewsChange ?? 0, periodLabel: "vs last month" }} />
          <StatCard
            label="Likes"
            value={fmt(item.likes)}
            icon={ThumbsUp}
            tone="pink"
            loading={!insights}
            trend={{ changePercent: insights?.likesChange ?? 0, periodLabel: "vs last month" }}
            trendText={signed(insights?.likesChange ?? 0)}
          />
          <StatCard
            label="Replies"
            value={fmt(replies?.total ?? item.replies)}
            icon={MessageCircle}
            tone="success"
            loading={!insights}
            trend={{ changePercent: insights?.repliesChange ?? 0, periodLabel: "vs last month" }}
            trendText={signed(insights?.repliesChange ?? 0)}
          />
          <StatCard label="Completion" value={`${item.completion}%`} icon={CircleCheck} tone="success" loading={!insights} trend={{ changePercent: insights?.completionChange ?? 0, periodLabel: "vs last month" }} />
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-4 border-b border-line px-6 py-5">
              <TypeTile item={item} className="h-12 w-[70px] shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-[17px] font-medium text-ink">{item.title}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <TypePill type={item.type} />
                  <GroupPill group={item.group} />
                  <span className="rounded-md bg-surface-page px-2.5 py-1 text-[13px] text-ink-muted">{ACCESS_SHORT[item.access]}</span>
                </div>
              </div>
            </div>
            <div className="px-6 py-5">
              {(full ? body : [intro]).map((p, i) => (
                <p key={i} className={cn("text-[15px] leading-7 text-ink-muted", i > 0 && "mt-3")}>
                  {p}
                </p>
              ))}
              {!intro && <p className="text-sm text-ink-subtle">No description yet.</p>}
              {item.type === "video" && item.videoUrl && (
                <a href={item.videoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-ink-muted underline">
                  Watch the video (opens in a new tab)
                </a>
              )}
              {item.type === "audio" && item.audio?.url && (
                <audio controls src={item.audio.url} className="mt-4 w-full">
                  <track kind="captions" />
                </audio>
              )}
              {body.length > 1 && (
                <button type="button" aria-expanded={full} onClick={() => setFull(!full)} className="mt-4 block text-[15px] font-medium text-brand-500 hover:underline">
                  {full ? "Show less" : "Read the whole piece"}
                </button>
              )}
            </div>
          </Card>

          {live ? (
            <Panel
              title={
                <>
                  Replies
                  <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[13px] font-medium text-brand-500">{fmt(replies?.total ?? item.replies)}</span>
                </>
              }
              aside={
                <div className="flex items-center gap-3">
                  {replies && replies.reported > 0 && (
                    <Tag className="bg-warning-soft py-1 text-[13px] text-[#b7791f]">{replies.reported} reported</Tag>
                  )}
                  <OptionPicker
                    label="Sort replies"
                    value={sort}
                    onChange={(s) => setSort(s)}
                    trigger={SORT_LABEL[sort]}
                    className="w-auto min-w-[150px]"
                    menuClassName="w-[200px]"
                    align="end"
                    options={(Object.keys(SORT_LABEL) as ReplySort[]).map((s) => ({ value: s, label: SORT_LABEL[s] }))}
                  />
                </div>
              }
            >
              {repliesPending ? (
                <div className="space-y-4 p-6">
                  {Array.from({ length: 3 }, (_, i) => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : replies?.items.length ? (
                <ul className="divide-y divide-line">
                  {replies.items.map((r) => (
                    <ReplyRow key={r.id} reply={r} now={now} actions={actions} />
                  ))}
                </ul>
              ) : (
                <p className="px-6 py-10 text-center text-sm text-ink-muted">No replies yet. Start the conversation with a reply as DANG.</p>
              )}
              {left > 0 && (
                <div className="border-t border-line py-4 text-center">
                  <button type="button" disabled={isFetching} onClick={() => setLimit(limit + MORE_REPLIES)} className="text-[15px] font-medium text-brand-500 hover:underline disabled:opacity-60">
                    {isFetching ? "Loading…" : left <= MORE_REPLIES ? `Load the other ${fmt(left)} replies` : `Load ${MORE_REPLIES} more replies (${fmt(left)} left)`}
                  </button>
                </div>
              )}
            </Panel>
          ) : (
            <Card className="px-6 py-10 text-center text-sm text-ink-muted">Replies open once this piece is published.</Card>
          )}
        </div>

        {live && (
          <div className="space-y-6">
            <ReplyBox item={item} />

            <Panel title="Who is replying">
              {replies ? (
                <ul className="space-y-5 p-6">
                  {tiers.map((t) => (
                    <li key={t}>
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-ink">{ACCESS_SHORT[t]}</span>
                        <span className="text-ink-muted">{replies.byTier[t]}</span>
                      </div>
                      <div
                        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-page"
                        role="progressbar"
                        aria-label={`${ACCESS_SHORT[t]} replies`}
                        aria-valuemin={0}
                        aria-valuemax={replies.total}
                        aria-valuenow={replies.byTier[t]}
                      >
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${replies.total ? (replies.byTier[t] / replies.total) * 100 : 0}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Skeleton className="m-6 h-32" />
              )}
            </Panel>

            <Panel title="Needs a look">
              <ul className="divide-y divide-line">
                {flagged.map((r) => (
                  <li key={r.id} className="flex items-center gap-4 px-6 py-5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#fdf0e3] text-[#c2701f]">
                      <Flag className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{flagged.length === 1 ? "1 reply reported" : `${first(r.author.name)}’s reply`}</span>
                      <span className="block text-xs leading-5 text-ink-subtle">
                        {r.author.name} · {(r.reportReason ?? "reported").toLowerCase()} · reported {r.reportCount === 2 ? "twice" : (r.reportCount ?? 1) > 2 ? `${r.reportCount} times` : "once"}
                      </span>
                    </span>
                    <Button variant="outline" onClick={() => actions.start.report(r)}>
                      Open
                    </Button>
                  </li>
                ))}
                <li className="flex items-center gap-4 px-6 py-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-page text-ink-muted">
                    <ShieldCheck className="size-4" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-ink">{flagged.length ? "Nothing else flagged" : "Nothing flagged"}</span>
                    <span className="block text-xs text-ink-subtle">The system checks every reply as it lands</span>
                  </span>
                </li>
              </ul>
            </Panel>
          </div>
        )}
      </div>

      <PreviewDialog
        open={preview}
        onClose={() => setPreview(false)}
        publishLabel=""
        data={{
          type: item.type,
          title: item.title,
          durationLabel: item.durationLabel,
          coverUrl: item.coverUrl,
          body: item.type === "read" ? item.article : item.description,
          newBadge: item.newBadge,
          replies: replies?.total ?? item.replies,
          dateLabel: item.publishAt ? formatWhen(item.publishAt).split(",")[0]! : "Not scheduled",
        }}
      />
      {actions.dialogs}
    </div>
  );
}
