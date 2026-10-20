"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bookmark,
  ChevronRight,
  Heart,
  Layers,
  MessageCircle,
  MoreHorizontal,
  Pin,
  PinOff,
  Repeat2,
  Send,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkline } from "@/components/ui/sparkline";
import { CURRENT_ADMIN } from "@/config/current-admin";
import { cn } from "@/lib/cn";
import { formatRelativeShort } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import {
  useCreatePost,
  usePinPost,
  useSpace,
  useSpacePosts,
  useSpaceSidebar,
} from "../../hooks/use-community";
import { postSchema, type PostValues } from "../../schemas/post.schema";
import type { SpacePost } from "../../type";

function Composer({ spaceId }: { spaceId: string }) {
  const create = useCreatePost(spaceId);
  const toast = useToastStore((s) => s.push);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PostValues>({
    resolver: zodResolver(postSchema),
    defaultValues: { body: "" },
  });

  const submit = handleSubmit((values) =>
    create.mutate(values.body, {
      onSuccess: () => {
        reset({ body: "" });
        toast({ tone: "success", title: "Post published" });
      },
      onError: () =>
        toast({
          tone: "error",
          title: "Couldn’t publish the post",
          description: "Please try again.",
        }),
    })
  );

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="flex items-start gap-3">
        <Avatar
          name={CURRENT_ADMIN.name}
          src={CURRENT_ADMIN.avatarUrl}
          className="size-11"
        />
        <div className="min-w-0 flex-1">
          <textarea
            aria-label="Write a post"
            aria-invalid={errors.body ? true : undefined}
            placeholder="Send updates on this space…"
            rows={2}
            className="w-full resize-none bg-transparent py-2 text-sm placeholder:text-ink-subtle"
            {...register("body")}
          />
          {errors.body && (
            <p className="text-xs text-danger">{errors.body.message}</p>
          )}
        </div>
        <Button
          type="submit"
          size="md"
          loading={create.isPending}
          className="self-end rounded-full px-6"
        >
          Post
        </Button>
      </form>
    </Card>
  );
}

function PostCard({
  post,
  onTogglePin,
}: {
  post: SpacePost;
  onTogglePin: () => void;
}) {
  return (
    <Card className="p-4">
      {post.isPinned && (
        <p className="mb-2 flex items-center gap-1.5 text-xs text-ink">
          <Pin className="size-3.5 fill-current" aria-hidden />
          Pinned
        </p>
      )}
      <div className="flex items-start gap-3">
        <Avatar
          name={post.author.name}
          src={post.author.avatarUrl}
          className="size-10"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{post.author.name}</span>
            {post.author.role === "moderator" && (
              <Badge tone="violet">Moderator</Badge>
            )}
            <span className="ml-auto text-sm text-ink-muted">
              {formatRelativeShort(post.createdAt)}
            </span>
            <DropdownMenu
              label={`Actions for post by ${post.author.name}`}
              triggerClassName="rounded-md p-1 text-ink hover:bg-black/5"
              trigger={<MoreHorizontal className="size-5" aria-hidden />}
              items={[
                {
                  id: "pin",
                  label: post.isPinned ? "Unpin post" : "Pin post",
                  icon: post.isPinned ? (
                    <PinOff className="size-4" aria-hidden />
                  ) : (
                    <Pin className="size-4" aria-hidden />
                  ),
                  onSelect: onTogglePin,
                },
              ]}
            />
          </div>
          <p className="mt-1 whitespace-pre-line text-sm leading-6">
            {post.body}
          </p>
          <span className="mt-2 inline-block rounded bg-brand-50 px-2 py-0.5 text-xs text-brand-500">
            {post.tag}
          </span>
          {/* Engagement is display-only: the admin app doesn't like or reply on members' behalf. */}
          <div className="mt-3 flex items-center gap-4 text-ink" aria-hidden>
            <Heart className="size-5 fill-danger text-danger" />
            <MessageCircle className="size-5" />
            <Repeat2 className="size-5" />
            <span className="ml-auto flex items-center gap-4">
              <Bookmark className="size-5" />
              <Send className="size-5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            {post.replyCount} replies • {post.likeCount} Likes
          </p>
        </div>
      </div>
    </Card>
  );
}

/** Orange while posts await approval, lavender once the queue is empty. */
function ModerationQueueLink({
  spaceId,
  pending,
}: {
  spaceId: string;
  pending: number;
}) {
  const hasPending = pending > 0;
  return (
    <Link
      href={`/community/spaces/${spaceId}/moderation`}
      className={cn(
        "flex items-center gap-3 rounded-card border p-3 transition-colors",
        hasPending
          ? "border-[#fbe1da] bg-[#fef1ee] hover:bg-[#fde6e0]"
          : "border-line bg-brand-50/60 hover:bg-brand-50"
      )}
    >
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-full",
          hasPending
            ? "bg-[#fcdcd4] text-[#e5533d]"
            : "bg-brand-100 text-brand-500"
        )}
      >
        <Layers className="size-5" aria-hidden />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-medium">Moderation Queue</span>
        <span
          className={cn(
            "block text-xs",
            hasPending ? "text-[#e5533d]" : "text-ink-muted"
          )}
        >
          {pending} pending {pending === 1 ? "post" : "posts"}
        </span>
      </span>
      <ChevronRight className="size-5" aria-hidden />
    </Link>
  );
}

export function Sidebar({ spaceId }: { spaceId: string }) {
  const { data: space } = useSpace(spaceId);
  const { data: summary } = useSpaceSidebar(spaceId);

  return (
    <aside className="space-y-4">
      <ModerationQueueLink
        spaceId={spaceId}
        pending={summary?.pendingPosts ?? 0}
      />

      <Card>
        <CardHeader title="About this space" className="border-b border-line" />
        <div className="space-y-4 p-4 text-sm">
          <div>
            <h3 className="text-[13px] font-medium">Description</h3>
            {space ? (
              <p className="mt-2 leading-6 text-ink-muted">
                {space.description}
              </p>
            ) : (
              <Skeleton className="mt-2 h-16" />
            )}
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="text-[13px] font-medium">Space Guidelines</h3>
            <ol className="mt-3 space-y-2.5">
              {space?.guidelines.map((rule, i) => (
                <li
                  key={`${i}-${rule}`}
                  className="flex items-start gap-2.5 text-ink-muted"
                >
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] text-brand-500">
                    {i + 1}
                  </span>
                  {rule}
                </li>
              ))}
              {space?.guidelines.length === 0 && (
                <li className="text-ink-subtle">No guidelines yet.</li>
              )}
            </ol>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Space activity" className="border-b border-line" />
        <div className="space-y-4 p-4">
          {summary ? (
            [
              {
                label: `${summary.repliesToday} replies today`,
                change: summary.repliesChange,
                series: summary.repliesSeries,
                color: "#5f55ec",
              },
              {
                label: `${summary.postsToday} posts today`,
                change: summary.postsChange,
                series: summary.postsSeries,
                color: "#2ca56b",
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium">{row.label}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-success">
                    <TrendingUp className="size-3.5" aria-hidden />+{row.change}
                    %
                  </p>
                </div>
                <Sparkline values={row.series} color={row.color} width={110} />
              </div>
            ))
          ) : (
            <Skeleton className="h-24" />
          )}
        </div>
      </Card>
    </aside>
  );
}

export function FeedTab({ spaceId }: { spaceId: string }) {
  const { data, isPending, isError, refetch } = useSpacePosts(spaceId);
  const pin = usePinPost(spaceId);
  const toast = useToastStore((s) => s.push);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <Composer spaceId={spaceId} />
        {isPending ? (
          Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-36" />
          ))
        ) : isError ? (
          <Card className="p-10 text-center text-sm text-ink-muted">
            Couldn’t load posts.{" "}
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
            No posts in this space yet.
          </Card>
        ) : (
          data.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onTogglePin={() =>
                pin.mutate(
                  { postId: post.id, isPinned: !post.isPinned },
                  {
                    onSuccess: () =>
                      toast({
                        tone: "success",
                        title: post.isPinned ? "Post unpinned" : "Post pinned",
                      }),
                    onError: () =>
                      toast({
                        tone: "error",
                        title: "Couldn’t update the post",
                      }),
                  }
                )
              }
            />
          ))
        )}
      </div>
      <Sidebar spaceId={spaceId} />
    </div>
  );
}
