"use client";

import { FileText, FolderOpen, Link2, Pin, Plus, Send, Smile, Star, Upload, Video, X } from "lucide-react";
import { Fragment, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { createId } from "@/lib/id";
import { useToastStore } from "@/stores/toast-store";
import type { Attachment, ChatMessage } from "../types";

const TZ = "Africa/Lagos";
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TZ });
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });

/** "Today", "Yesterday", a weekday within the last week, else "12 Oct 2026". */
export function dayLabel(iso: string, now = new Date()): string {
  const key = dayKey(iso);
  if (key === dayKey(now.toISOString())) return "Today";
  if (key === dayKey(new Date(now.getTime() - 86_400_000).toISOString())) return "Yesterday";
  const days = (now.getTime() - new Date(iso).getTime()) / 86_400_000;
  if (days < 7) return new Date(iso).toLocaleDateString("en-US", { weekday: "long", timeZone: TZ });
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
}

const QUICK_EMOJI = ["👍", "❤️", "😊", "🎉", "🙏", "🔥", "👏", "💡", "😂", "💯", "🙌", "✨"] as const;

function AttachmentChip({ a, onRemove }: { a: Attachment; onRemove?: () => void }) {
  const Icon = a.kind === "link" ? Link2 : a.kind === "image" ? FileText : FolderOpen;
  const body = (
    <>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="max-w-[180px] truncate">{a.label}</span>
    </>
  );
  const cls = "inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] text-ink";
  return (
    <span className="inline-flex items-center">
      {a.url && !onRemove ? (
        <a href={a.url} target="_blank" rel="noreferrer" download={a.kind !== "link" ? a.label : undefined} className={cn(cls, "hover:border-brand-200")}>
          {body}
        </a>
      ) : (
        <span className={cls}>
          {body}
          {onRemove && (
            <button type="button" onClick={onRemove} aria-label={`Remove ${a.label}`} className="-mr-1 rounded-full p-0.5 hover:bg-black/5">
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </span>
      )}
    </span>
  );
}

export function MessageItem({ m, onReact, mine, actions }: { m: ChatMessage; onReact: (emoji: string) => void; mine?: boolean; actions?: ReactNode }) {
  return (
    <li id={`msg-${m.id}`} className="group/msg relative flex scroll-mt-24 gap-3 rounded-xl">
      {actions && (
        <div className="absolute right-0 top-6 z-10 opacity-0 transition-opacity focus-within:opacity-100 group-hover/msg:opacity-100 has-[[aria-expanded=true]]:opacity-100">
          {actions}
        </div>
      )}
      <Avatar name={m.author.name} src={m.author.avatarUrl} className="size-10" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[15px]">
          <span className="font-medium text-ink">{mine ? "You" : m.author.name}</span>
          {m.author.isAdmin && <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] text-brand-500">Admin</span>}
          <time dateTime={m.at} className="text-sm text-ink-subtle">{time(m.at)}</time>
          {m.pinned && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-500">
              <Pin className="size-3 fill-current" aria-hidden /> Pinned
            </span>
          )}
          {m.starred && <Star className="size-3.5 fill-[#f0a30a] text-[#f0a30a]" aria-label="Starred" />}
        </p>
        {m.body && (
          <p className="mt-2 inline-block max-w-[640px] whitespace-pre-line rounded-2xl rounded-tl-sm bg-surface-page px-3.5 py-2.5 text-sm leading-6 text-ink-muted">
            {m.body}
          </p>
        )}
        {m.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.imageUrl} alt={`Image shared by ${m.author.name}`} className="mt-2 max-h-[240px] w-full max-w-[400px] rounded-2xl border border-line object-cover" />
        )}
        {m.attachments.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {m.attachments.map((a) => <AttachmentChip key={a.id} a={a} />)}
          </div>
        )}
        {m.reactions.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {m.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                aria-pressed={r.mine}
                aria-label={`${r.emoji} ${r.count}${r.mine ? ", you reacted" : ""}`}
                onClick={() => onReact(r.emoji)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-medium transition-colors",
                  r.mine ? "border-brand-200 bg-brand-50 text-brand-700" : "border-line bg-white text-ink hover:bg-surface-page"
                )}
              >
                <span aria-hidden>{r.emoji}</span> {r.count}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/** Messages grouped under day dividers ("Friday", "Today"). Shared by the Inner Circle chat and Messages. */
export function MessageList({
  messages,
  onReact,
  mineId,
  className,
  renderActions,
}: {
  messages: readonly ChatMessage[];
  onReact: (messageId: string, emoji: string) => void;
  /** Hover toolbar per message (Inner Circle admin actions). */
  renderActions?: (m: ChatMessage) => ReactNode;
  /** Author id shown as "You". */
  mineId?: string;
  className?: string;
}) {
  return (
    <ul className={cn("space-y-6", className)}>
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const newDay = !prev || dayKey(prev.at) !== dayKey(m.at);
        return (
          <Fragment key={m.id}>
            {newDay && i > 0 && (
              <li role="separator" className="flex items-center gap-3 text-sm text-ink-muted">
                <span className="h-px flex-1 bg-line" />
                {dayLabel(m.at)}
                <span className="h-px flex-1 bg-line" />
              </li>
            )}
            <MessageItem m={m} mine={mineId !== undefined && m.author.id === mineId} onReact={(emoji) => onReact(m.id, emoji)} actions={renderActions?.(m)} />
          </Fragment>
        );
      })}
    </ul>
  );
}

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

const MAX_FILE = 10 * 1024 * 1024;

export interface ComposerSend {
  body: string;
  attachments: Attachment[];
  imageUrl?: string;
}

export function Composer({
  onSend,
  sending,
  onVideo,
  placeholder = "Enter your response…",
  label,
  className,
}: {
  onSend: (input: ComposerSend) => Promise<unknown>;
  sending: boolean;
  /** Shows the video button (Inner Circle opens the meeting drawer). */
  onVideo?: () => void;
  placeholder?: string;
  label: string;
  className?: string;
}) {
  const toast = useToastStore((s) => s.push);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [image, setImage] = useState<{ url: string; name: string } | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const empty = !body.trim() && files.length === 0 && !image;

  const submit = () => {
    if (empty || sending) return;
    onSend({ body, attachments: files, imageUrl: image?.url }).then(
      () => {
        setBody("");
        setFiles([]);
        setImage(null);
      },
      () => toast({ tone: "error", title: "Message not sent", description: "Please try again." })
    );
  };

  const pick = async (file: File | undefined, asImage: boolean) => {
    if (!file) return;
    if (file.size > MAX_FILE) {
      toast({ tone: "error", title: "File is too large", description: "Keep uploads under 10 MB." });
      return;
    }
    const url = await readAsDataUrl(file);
    if (asImage) {
      if (!file.type.startsWith("image/")) {
        toast({ tone: "error", title: "Choose an image", description: "PNG, JPG, GIF or WebP." });
        return;
      }
      setImage({ url, name: file.name });
    } else setFiles((prev) => [...prev, { id: createId(), kind: "file", label: file.name, url }]);
  };

  const iconBtn = "rounded-md p-1.5 text-ink hover:bg-black/5";

  return (
    <div className={cn("space-y-2", className)}>
      {(files.length > 0 || image) && (
        <div className="flex flex-wrap items-center gap-2 pl-12">
          {image && (
            <span className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={image.name} className="size-14 rounded-lg object-cover" />
              <button type="button" onClick={() => setImage(null)} aria-label="Remove image" className="absolute -right-1.5 -top-1.5 rounded-full bg-ink p-0.5 text-white">
                <X className="size-3" aria-hidden />
              </button>
            </span>
          )}
          {files.map((a) => (
            <AttachmentChip key={a.id} a={a} onRemove={() => setFiles((prev) => prev.filter((x) => x.id !== a.id))} />
          ))}
        </div>
      )}
      <form
        className="flex items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="Attach a file" className="shrink-0 rounded-full p-1 text-ink hover:bg-black/5">
          <Plus className="size-6 rounded-full border-2 border-current p-0.5" aria-hidden />
        </button>
        <div className="relative flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full border border-line bg-white pl-4 pr-2 shadow-sm focus-within:border-brand-500">
          <input
            ref={inputRef}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            maxLength={2000}
            className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-ink-subtle focus:outline-none focus-visible:outline-none focus-visible:ring-0"
          />
          <button type="button" onClick={() => setEmojiOpen((o) => !o)} aria-label="Insert emoji" aria-expanded={emojiOpen} className={iconBtn}>
            <Smile className="size-5" aria-hidden />
          </button>
          {onVideo && (
            <button type="button" onClick={onVideo} aria-label="Schedule a video session" className={iconBtn}>
              <Video className="size-5" aria-hidden />
            </button>
          )}
          <button type="button" onClick={() => imageRef.current?.click()} aria-label="Upload an image" className={iconBtn}>
            <Upload className="size-5" aria-hidden />
          </button>
          {emojiOpen && (
            <div role="dialog" aria-label="Emoji" className="absolute bottom-14 right-2 z-10 grid grid-cols-6 gap-1 rounded-xl border border-line bg-white p-2 shadow-lg">
              {QUICK_EMOJI.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    setBody((b) => b + e);
                    setEmojiOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="rounded-md p-1.5 text-lg hover:bg-surface-page"
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="submit"
          disabled={empty || sending}
          aria-label="Send message"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          <Send className="size-5" aria-hidden />
        </button>
        <input ref={fileRef} type="file" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void pick(e.target.files?.[0], false); e.target.value = ""; }} />
        <input ref={imageRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void pick(e.target.files?.[0], true); e.target.value = ""; }} />
      </form>
    </div>
  );
}
