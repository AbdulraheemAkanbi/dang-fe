"use client";

import { ArrowLeft, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { useNow } from "@/features/events/components/live-sessions";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useCreateFeedPost, useThread } from "../hooks/use-feed";
import type { FeedPost, ThreadSort } from "../types";
import { FeedLayout } from "./feed-screen";
import { usePostActions } from "./post-actions";
import { PostFull, ReplyCard, fmt } from "./post-card";

const SORT_LABEL: Record<ThreadSort, string> = { recent: "Newest first", relevant: "Most relevant" };
const MAX = 1000;

/** Replies go out as the signed-in account (`POST /posts` with `parentId`). */
function ReplyBox({ to, onDone, boxRef }: { to: FeedPost; onDone: () => void; boxRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const me = useCurrentAdmin().data;
  const toast = useToastStore((s) => s.push);
  const create = useCreateFeedPost();
  const [text, setText] = useState("");
  const send = () =>
    text.trim() &&
    create.mutate(
      { as: "me", body: text.trim(), parentId: to.id },
      {
        onSuccess: () => {
          setText("");
          onDone();
          toast({ tone: "success", title: "Reply posted" });
        },
        onError: (e) => toast({ tone: "error", title: "Couldn’t post your reply", description: errorMessage(e) }),
      },
    );
  return (
    <div className="flex gap-3 rounded-[16px] bg-white p-4">
      <Avatar name={me?.name ?? "You"} src={me?.avatarUrl} className="size-8" />
      <div className="min-w-0 flex-1">
        {to.parentId && (
          <p className="mb-1 flex items-center gap-1 text-xs text-ink-muted">
            Replying to {to.anonymous ? "Anonymous Sister" : to.author.name}
            <button type="button" aria-label="Reply to the post instead" onClick={onDone} className="rounded p-0.5 hover:bg-black/5">
              <X className="size-3" />
            </button>
          </p>
        )}
        <textarea
          ref={boxRef}
          value={text}
          maxLength={MAX}
          rows={2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && send()}
          placeholder="Write a reply as yourself"
          aria-label="Reply"
          className="w-full resize-none bg-transparent text-sm leading-6 text-ink outline-none placeholder:text-ink-subtle"
        />
        <div className="flex items-center justify-end gap-3">
          <span className="text-xs text-ink-subtle">
            {text.length}/{MAX}
          </span>
          <Button size="sm" className="rounded-full px-4" loading={create.isPending} disabled={!text.trim()} onClick={send}>
            Reply
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ThreadScreen({ id }: { id: string }) {
  const router = useRouter();
  const now = useNow(60_000);
  const [sort, setSort] = useState<ThreadSort>("recent");
  const thread = useThread(id, sort);
  const actions = usePostActions();
  const [replyTo, setReplyTo] = useState<FeedPost | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const post = thread.data?.pages[0]?.post;
  const replies = thread.data?.pages.flatMap((p) => p.items) ?? [];

  const startReply = (to: FeedPost) => {
    setReplyTo(to);
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  };

  return (
    <FeedLayout tab="for_you">
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/home"))} className="flex size-8 items-center justify-center rounded-full bg-white text-ink shadow-sm hover:bg-surface-page">
          <ArrowLeft className="size-4" />
        </button>
        <div>
          <p className="font-heading text-[17px] font-medium text-ink">Post</p>
          {post && (
            <p className="text-xs text-ink-muted">
              {[post.space?.name, `${fmt(post.replies)} repl${post.replies === 1 ? "y" : "ies"}`].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      {thread.isPending ? (
        <div className="h-48 animate-pulse rounded-[20px] bg-white" />
      ) : thread.isError || !post ? (
        <div className="rounded-[20px] bg-white p-8 text-center">
          <p className="font-medium text-ink">Couldn’t open this post</p>
          <p className="mt-1 text-sm text-ink-muted">{thread.isError ? errorMessage(thread.error) : "It may have been removed."}</p>
        </div>
      ) : (
        <>
          <PostFull post={post} now={now} menu={actions.menu(post, { inThread: true })} onReply={() => startReply(post)} />
          <ReplyBox to={replyTo ?? post} boxRef={box} onDone={() => setReplyTo(null)} />

          <div className="flex items-center justify-between pt-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-ink-muted">Replies</h2>
            <label className="text-xs text-ink-muted">
              <span className="sr-only">Sort replies</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as ThreadSort)} className="bg-transparent text-xs text-ink-muted outline-none hover:text-ink">
                {(Object.keys(SORT_LABEL) as ThreadSort[]).map((s) => (
                  <option key={s} value={s}>
                    {SORT_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {replies.length === 0 ? (
            <p className="rounded-[16px] bg-white p-6 text-center text-sm text-ink-muted">No replies yet.</p>
          ) : (
            <div className="space-y-2.5">
              {replies.map((r) => (
                <ReplyCard key={r.id} reply={r} now={now} menu={actions.menu(r, { inThread: true })} onReply={() => startReply(r)} />
              ))}
            </div>
          )}
          {thread.hasNextPage && (
            <Button variant="outline" className="w-full rounded-full" loading={thread.isFetchingNextPage} onClick={() => thread.fetchNextPage()}>
              Show more replies
            </Button>
          )}
        </>
      )}
      {actions.dialogs}
    </FeedLayout>
  );
}
