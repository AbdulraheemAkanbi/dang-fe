"use client";

import { LikeButton, useLikeToggle } from "@/components/ui/like-button";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Info,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatRelativeLong, formatRelativeShort } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useModeratePost, usePendingPosts, useTogglePendingLike } from "../../hooks/use-community";
import type { ModerationDecision, PendingPost, PostAuthor } from "../../type";

function QueueCard({
  post,
  selected,
  onSelect,
  onDecide,
}: {
  post: PendingPost;
  selected: boolean;
  onSelect: () => void;
  onDecide: (decision: ModerationDecision) => void;
}) {
  const toggleLike = useTogglePendingLike(post.spaceId);
  const like = useLikeToggle({ liked: Boolean(post.likedByMe), count: 0, toggle: () => toggleLike.mutateAsync(post.id) });
  return (
    <Card
      className={cn(
        "relative min-h-[172px] p-4 pb-8 transition-colors",
        selected ? "border-brand-500 bg-brand-50/40" : "hover:border-brand-200"
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar
          name={post.author.name}
          src={post.author.avatarUrl}
          className="size-10"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {/* Stretched button: the whole card selects the post, the menu stays clickable above it. */}
            <button
              type="button"
              onClick={onSelect}
              aria-pressed={selected}
              className="text-left text-[15px] font-medium after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500"
            >
              {post.author.name}
            </button>
            <span className="ml-auto text-sm text-ink-muted">
              {formatRelativeShort(post.createdAt)}
            </span>
            <div className="relative z-10">
              <DropdownMenu
                label={`Actions for post by ${post.author.name}`}
                triggerClassName="rounded-md p-1 text-ink hover:bg-black/5"
                trigger={<MoreHorizontal className="size-5" aria-hidden />}
                items={[
                  {
                    id: "approve",
                    label: "Approve post",
                    icon: <Check className="size-4" aria-hidden />,
                    onSelect: () => onDecide("approve"),
                  },
                  {
                    id: "reject",
                    label: "Reject post",
                    tone: "danger",
                    icon: <X className="size-4" aria-hidden />,
                    onSelect: () => onDecide("reject"),
                  },
                ]}
              />
            </div>
          </div>
          <p className="mt-1 line-clamp-2 text-sm leading-6">{post.body}</p>
          <span className="mt-2 inline-block rounded bg-brand-50 px-2 py-0.5 text-xs text-brand-500">
            {post.tag}
          </span>
          {/* Your like is kept and shows on the post once it is approved; the rest is display-only. */}
          <div className="mt-4 flex items-center gap-4 text-ink">
            <LikeButton liked={like.liked} onClick={like.onClick} />
            <span className="flex items-center gap-4" aria-hidden>
              <MessageCircle className="size-5" />
              <Repeat2 className="size-5" />
            </span>
            <span className="ml-auto flex items-center gap-4" aria-hidden>
              <Bookmark className="size-5" />
              <Send className="size-5" />
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

function AuthorLine({ author, at }: { author: PostAuthor; at: string }) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="text-[15px] font-medium">{author.name}</span>
      <span className="text-[11px] text-ink-subtle">
        {formatRelativeLong(at)}
      </span>
    </p>
  );
}

function PostDetails({
  post,
  onClose,
  onDecide,
}: {
  post: PendingPost;
  onClose: () => void;
  onDecide: (decision: ModerationDecision) => void;
}) {
  return (
    <Card className="xl:sticky xl:top-6">
      <div className="mx-4 flex items-center justify-between border-b border-line py-4">
        <h2 className="text-[15px] font-semibold text-ink">Post details</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close post details"
          className="rounded-md p-1 text-ink hover:bg-black/5"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="px-4 pt-4">
        <div className="flex items-center gap-3">
          <Avatar
            name={post.author.name}
            src={post.author.avatarUrl}
            className="size-10"
          />
          <AuthorLine author={post.author} at={post.createdAt} />
        </div>
        <p className="mt-3 max-w-[300px] whitespace-pre-line text-sm leading-6 text-ink-muted">
          {post.body}
        </p>
        {post.imageUrl && (
          <Image
            src={post.imageUrl}
            alt=""
            width={400}
            height={150}
            className="mt-4 h-[150px] w-full rounded-lg object-cover"
          />
        )}
      </div>

      <div className="mx-4 mt-5 border-t border-line">
        {post.thread.length > 0 && (
          <ol className="pt-5" aria-label="Thread">
            {post.thread.map((reply, i) => (
              <li key={reply.id} className="relative flex gap-3 pb-5">
                {i < post.thread.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute bottom-0 left-5 top-12 w-px -translate-x-1/2 bg-line"
                  />
                )}
                <Avatar
                  name={reply.author.name}
                  src={reply.author.avatarUrl}
                  className="size-10"
                />
                <div className="min-w-0 flex-1">
                  <AuthorLine author={reply.author} at={reply.createdAt} />
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink-muted">
                    {reply.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div
        className={cn(
          "space-y-3 px-4 pb-4",
          post.thread.length > 0 ? "pt-1" : "pt-16"
        )}
      >
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline-danger"
            leftIcon={<X className="size-3.5" aria-hidden />}
            onClick={() => onDecide("reject")}
          >
            Reject
          </Button>
          <Button
            leftIcon={<Check className="size-3.5" aria-hidden />}
            onClick={() => onDecide("approve")}
          >
            Approve
          </Button>
        </div>
        <p className="flex gap-2.5 rounded-lg border border-brand-100 bg-brand-50 p-3 text-xs leading-5 text-ink-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-brand-500" aria-hidden />
          Approving this post will make it visible to all members in this
          space.
        </p>
      </div>
    </Card>
  );
}

const REASON_MAX = 280;

function ModerationDialog({
  confirm,
  loading,
  onConfirm,
  onCancel,
}: {
  confirm: { post: PendingPost; decision: ModerationDecision } | null;
  loading: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const isReject = confirm?.decision === "reject";
  const name = confirm?.post.author.name ?? "this member";

  return (
    <ConfirmDialog
      open={confirm !== null}
      tone={isReject ? "danger" : "primary"}
      title={isReject ? "Reject this post?" : "Approve this post?"}
      description={
        isReject
          ? `${name}’s post will be removed from the queue and won’t be published in this space. This can’t be undone.`
          : `${name}’s post will be published to the feed and visible to all members in this space.`
      }
      confirmLabel={isReject ? "Reject post" : "Approve post"}
      loading={loading}
      onConfirm={() => onConfirm(reason.trim())}
      onCancel={onCancel}
    >
      {isReject && (
        <label className="block text-sm">
          <span className="font-medium">
            Reason <span className="font-normal text-ink-subtle">(optional)</span>
          </span>
          <Textarea
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Let the member know why their post wasn’t approved…"
            className="mt-1.5 py-2"
          />
          <span className="mt-1 block text-right text-xs text-ink-subtle">
            {reason.length}/{REASON_MAX}
          </span>
        </label>
      )}
    </ConfirmDialog>
  );
}

export function ModerationQueueScreen({ spaceId }: { spaceId: string }) {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const { data, isPending, isError, refetch } = usePendingPosts(
    spaceId,
    debounced
  );
  const moderate = useModeratePost(spaceId);
  const toast = useToastStore((s) => s.push);
  // undefined = follow the first post; null = the admin closed the panel.
  const [selectedId, setSelectedId] = useState<string | null | undefined>();
  const [confirm, setConfirm] = useState<{
    post: PendingPost;
    decision: ModerationDecision;
  } | null>(null);

  const selected =
    selectedId === null
      ? undefined
      : (data?.find((p) => p.id === selectedId) ?? data?.[0]);

  const decide = (post: PendingPost, decision: ModerationDecision) =>
    setConfirm({ post, decision });

  const submit = (reason: string) => {
    if (!confirm) return;
    const { post, decision } = confirm;
    moderate.mutate(
      { postId: post.id, decision, reason: reason || undefined },
      {
        onSuccess: () => {
          setConfirm(null);
          setSelectedId(undefined);
          toast({
            tone: "success",
            title: decision === "approve" ? "Post approved" : "Post rejected",
            description:
              decision === "approve"
                ? `${post.author.name}’s post is now live in the feed.`
                : undefined,
          });
        },
        onError: () =>
          toast({
            tone: "error",
            title: "Couldn’t update the post",
            description: "Please try again.",
          }),
      }
    );
  };

  return (
    <div className="space-y-5">
      <Link
        href={`/community/spaces/${spaceId}`}
        className="inline-flex items-center gap-2 text-sm text-ink hover:text-brand-500"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to Community
      </Link>

      <div>
        <h1 className="font-heading text-[26px] font-medium">
          Moderation Queue
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Review and manage posts awaiting approval in this space
        </p>
      </div>

      <SearchInput
        aria-label="Search pending posts"
        placeholder="Search by member name or post content..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="h-[42px] bg-white"
      />

      <div
        className={cn(
          "grid items-start gap-3",
          selected && "xl:grid-cols-[minmax(0,1fr)_380px]"
        )}
      >
        <div className="space-y-3">
          {isPending ? (
            Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[172px]" />
            ))
          ) : isError ? (
            <Card className="p-10 text-center text-sm text-ink-muted">
              Couldn’t load the moderation queue.{" "}
              <button
                type="button"
                onClick={() => void refetch()}
                className="font-medium text-brand-500 hover:underline"
              >
                Try again
              </button>
            </Card>
          ) : data.length === 0 ? (
            <Card className="p-10 text-center text-sm text-ink-subtle">
              {debounced
                ? "No pending posts match your search."
                : "You’re all caught up — no posts are awaiting approval."}
            </Card>
          ) : (
            data.map((post) => (
              <QueueCard
                key={post.id}
                post={post}
                selected={post.id === selected?.id}
                onSelect={() => setSelectedId(post.id)}
                onDecide={(decision) => decide(post, decision)}
              />
            ))
          )}
        </div>
        {selected && (
          <div className="order-first xl:order-none">
            <PostDetails
              post={selected}
              onClose={() => setSelectedId(null)}
              onDecide={(decision) => decide(selected, decision)}
            />
          </div>
        )}
      </div>

      <ModerationDialog
        // Remount per post so the reason field starts empty each time.
        key={confirm ? `${confirm.post.id}-${confirm.decision}` : "closed"}
        confirm={confirm}
        loading={moderate.isPending}
        onConfirm={submit}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
