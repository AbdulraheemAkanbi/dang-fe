"use client";

import { AtSign, ChevronDown, Hash, ImageIcon, Info, Smile, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useCreateFeedPost, useMentionSearch, usePostTargets, useTrending } from "../hooks/use-feed";
import type { PostAs } from "../types";

const MAX_ME = 1000;
const MAX_DANG = 2000;
const MAX_PHOTOS = 4;
const MAX_BYTES = 10 * 1024 * 1024;
const EMOJI = ["❤️", "🙏", "👏", "😊", "😂", "🥹", "💜", "🔥", "🌱", "✨"];

/** The @ or # word the caret is in, if any. */
function tokenAt(text: string, caret: number): { kind: "@" | "#"; query: string; start: number } | null {
  const m = /(^|\s)([@#])(\w*)$/.exec(text.slice(0, caret));
  if (!m) return null;
  return { kind: m[2] as "@" | "#", query: m[3] ?? "", start: caret - (m[3]?.length ?? 0) - 1 };
}

function useMe() {
  const me = useCurrentAdmin().data;
  return { name: me?.name ?? "You", avatarUrl: me?.avatarUrl };
}

function DangMark({ className }: { className?: string }) {
  return <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-brand-500 font-heading font-semibold text-white", className)}>D</span>;
}

/** Closes on outside click and Escape. */
function Popover({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref} className={cn("absolute z-30 rounded-[20px] bg-white shadow-[0_16px_48px_-12px_rgba(16,24,40,0.25)] ring-1 ring-black/5", className)}>
      {children}
    </div>
  );
}

/** "Post as": DANG (the community account) or your own profile. */
function PostAsPicker({ value, onChange }: { value: PostAs; onChange: (v: PostAs) => void }) {
  const [open, setOpen] = useState(false);
  const me = useMe();
  const option = ({ v, avatar, title, text }: { v: PostAs; avatar: ReactNode; title: string; text: string }) => (
    <button
      key={v}
      type="button"
      role="radio"
      aria-checked={value === v}
      onClick={() => {
        onChange(v);
        setOpen(false);
      }}
      className={cn("flex w-full items-center gap-3 px-5 py-4 text-left", value === v ? "bg-brand-50/70" : "hover:bg-surface-page")}
    >
      {avatar}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[15px] font-medium", value === v ? "text-brand-500" : "text-ink")}>{title}</span>
        <span className={cn("block text-xs leading-5", value === v ? "text-brand-500/90" : "text-ink-muted")}>{text}</span>
      </span>
      <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", value === v ? "border-brand-500" : "border-line")}>
        {value === v && <span className="size-2.5 rounded-full bg-brand-500" />}
      </span>
    </button>
  );
  return (
    <span className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50/50 px-3 py-1 text-[13px] font-medium text-brand-500 hover:bg-brand-50"
      >
        {value === "dang" ? "DANG" : me.name.split(" ")[0]}
        <ChevronDown className="size-3.5" aria-hidden />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="left-0 top-9 w-[323px] overflow-hidden">
        <p className="border-b border-line px-5 py-4 text-[15px] font-medium text-ink">Post as</p>
        <div role="radiogroup" aria-label="Post as">
          {option({ v: "dang", avatar: <DangMark className="size-10 text-lg" />, title: "DANG", text: "The community account. Shows as official." })}
          {option({ v: "me", avatar: <Avatar name={me.name} src={me.avatarUrl} className="size-10" />, title: me.name, text: "Your own profile. Members see you, not DANG." })}
        </div>
        <p className="m-4 mt-2 flex gap-2.5 rounded-xl border border-line bg-surface-page/60 px-4 py-3 text-xs leading-5 text-ink-muted">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Either way the post goes in the normal feed. Nothing is pinned unless you pin it.
        </p>
      </Popover>
    </span>
  );
}

type Start = "photo" | "mention" | "tag" | null;

/** The card at the top of the feed. Writing opens the Create post dialog. */
export function ComposerCard() {
  const [as, setAs] = useState<PostAs>("dang");
  const [open, setOpen] = useState<{ start: Start } | null>(null);
  const me = useMe();
  const tool = "flex size-8 items-center justify-center rounded-full text-brand-500 hover:bg-brand-50";
  return (
    <div className="rounded-[20px] bg-white p-[18px] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center gap-2 text-[13px] text-ink-muted">
        Posting as <PostAsPicker value={as} onChange={setAs} />
        <span className="ml-auto text-xs text-ink-subtle">{as === "dang" ? "Goes to every member" : "Members see you"}</span>
      </div>
      <div className="mt-3 flex gap-3">
        {as === "dang" ? <DangMark className="size-[42px] text-lg" /> : <Avatar name={me.name} src={me.avatarUrl} className="size-[42px]" />}
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => setOpen({ start: null })} className="w-full py-2 text-left text-[15px] text-ink-subtle hover:text-ink-muted">
            Say something to the community
          </button>
          <div className="mt-1 flex items-center gap-1">
            {as === "me" && (
              <button type="button" aria-label="Add photos" title="Add photos" className={tool} onClick={() => setOpen({ start: "photo" })}>
                <ImageIcon className="size-[18px]" />
              </button>
            )}
            <button type="button" aria-label="Mention someone" title="Mention someone" className={tool} onClick={() => setOpen({ start: "mention" })}>
              <AtSign className="size-[18px]" />
            </button>
            <button type="button" aria-label="Add a hashtag" title="Add a hashtag" className={tool} onClick={() => setOpen({ start: "tag" })}>
              <Hash className="size-[18px]" />
            </button>
            <button type="button" aria-label="Add an emoji" title="Add an emoji" className={tool} onClick={() => setOpen({ start: null })}>
              <Smile className="size-[18px]" />
            </button>
            <Button className="ml-auto h-10 rounded-full px-5 shadow-[0_6px_16px_-6px_rgba(98,84,219,0.7)]" onClick={() => setOpen({ start: null })}>
              Post
            </Button>
          </div>
        </div>
      </div>
      {open && <CreatePostDialog as={as} onAsChange={setAs} start={open.start} onClose={() => setOpen(null)} />}
    </div>
  );
}

type Photo = { file: File; url: string };

function CreatePostDialog({ as, onAsChange, start, onClose }: { as: PostAs; onAsChange: (v: PostAs) => void; start: Start; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const targets = usePostTargets();
  const trending = useTrending().data;
  const create = useCreateFeedPost();
  const [text, setText] = useState(start === "mention" ? "@" : start === "tag" ? "#" : "");
  const [caret, setCaret] = useState(text.length);
  const [spaceId, setSpaceId] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [emoji, setEmoji] = useState(false);
  const [active, setActive] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const filePick = useRef<HTMLInputElement>(null);
  const max = as === "dang" ? MAX_DANG : MAX_ME;

  const token = tokenAt(text, caret);
  const q = useDebouncedValue(token?.kind === "@" ? token.query : "", 200);
  const people = useMentionSearch(q).data ?? [];
  const suggestions =
    token?.kind === "@"
      ? people.map((u) => ({ key: u.id, insert: `@${u.handle} `, label: u.name, hint: `@${u.handle}`, avatar: u.avatarUrl }))
      : token?.kind === "#"
        ? (trending?.hashtags ?? [])
            .filter((t) => t.tag.toLowerCase().startsWith(token.query.toLowerCase()))
            .slice(0, 6)
            .map((t) => ({ key: t.tag, insert: `#${t.tag} `, label: `#${t.tag}`, hint: t.posts ? `${t.posts} posts today` : "", avatar: undefined }))
        : [];

  useEffect(() => {
    if (start === "photo") filePick.current?.click();
    area.current?.focus();
  }, [start]);

  // Object URLs are revoked when the dialog closes.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const insert = (value: string, from = token?.start ?? caret) => {
    const next = text.slice(0, from) + value + text.slice(caret);
    setText(next.slice(0, max));
    const pos = Math.min(from + value.length, max);
    setCaret(pos);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(pos, pos);
    });
  };

  const addFiles = (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    const big = files.filter((f) => f.size > MAX_BYTES);
    if (big.length) toast({ tone: "error", title: "Files must be under 10 MB", description: big.map((f) => f.name).join(", ") });
    const ok = files.filter((f) => f.size <= MAX_BYTES).slice(0, MAX_PHOTOS - photos.length);
    setPhotos((p) => [...p, ...ok.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };

  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url);
    setPhotos((p) => p.filter((x) => x.url !== url));
  };

  const post = () => {
    const body = text.trim();
    if (!body) return;
    create.mutate(
      { as, body, spaceId: spaceId || (as === "dang" ? targets.data?.allSistersId : undefined), anonymous: as === "me" && anonymous, files: as === "me" ? photos.map((p) => p.file) : [] },
      {
        onSuccess: () => {
          onClose();
          toast({
            tone: "success",
            title: as === "me" && anonymous ? "Sent for review" : "Posted",
            description: as === "me" && anonymous ? "Anonymous posts go live once a moderator approves them." : as === "dang" ? "Members see it from DANG." : undefined,
          });
        },
        onError: (e) => toast({ tone: "error", title: "Couldn’t post that", description: errorMessage(e) }),
      },
    );
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (i + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insert(suggestions[Math.min(active, suggestions.length - 1)]!.insert);
        return;
      }
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) post();
  };

  const spaceOptions = targets.data?.spaces ?? [];
  const tool = "flex size-10 items-center justify-center rounded-full border border-line text-ink-muted hover:bg-brand-50 hover:text-brand-500 disabled:pointer-events-none disabled:opacity-40";

  return (
    <Dialog open onClose={onClose} label="Create post" placement="center" dismissible={!create.isPending} className="w-full max-w-[520px] rounded-[24px]">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-8 items-center justify-center rounded-full bg-surface-page text-ink hover:bg-black/5">
          <X className="size-4" />
        </button>
        <h2 className="font-heading text-[17px] font-medium text-ink">Create post</h2>
        <Button className="ml-auto h-9 rounded-full px-5" loading={create.isPending} disabled={!text.trim() || text.length > max} onClick={post}>
          Post
        </Button>
      </div>
      <div className="space-y-4 px-5 pb-5 pt-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-muted">
          <span className="flex items-center gap-2">
            Posting as <PostAsPicker value={as} onChange={onAsChange} />
          </span>
          <label className="flex items-center gap-2">
            Posting in
            <span className="relative">
              <select
                value={spaceId}
                onChange={(e) => setSpaceId(e.target.value)}
                className="appearance-none rounded-lg border border-brand-100 bg-brand-50/50 py-1 pl-3 pr-7 text-[13px] font-medium text-brand-500 outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
              >
                <option value="">All Sisters</option>
                {spaceOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-brand-500" aria-hidden />
            </span>
          </label>
        </div>

        <div className="relative">
          <textarea
            ref={area}
            value={text}
            maxLength={max}
            rows={6}
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart);
              setActive(0);
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onKeyDown={onKeyDown}
            placeholder={as === "dang" ? "What should the community hear from DANG?" : "What’s on your mind, sister?"}
            aria-label="Post"
            className="w-full resize-none rounded-2xl border border-line px-4 py-3 text-[15px] leading-6 text-ink outline-none placeholder:text-ink-subtle focus:border-brand-300"
          />
          {suggestions.length > 0 && (
            <ul role="listbox" aria-label={token?.kind === "@" ? "Members" : "Hashtags"} className="absolute inset-x-2 top-full z-20 mt-1 max-h-56 overflow-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-black/5">
              {suggestions.map((s, i) => (
                <li key={s.key} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insert(s.insert);
                    }}
                    className={cn("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm", i === active ? "bg-brand-50" : "hover:bg-surface-page")}
                  >
                    {token?.kind === "@" && <Avatar name={s.label} src={s.avatar} className="size-7" />}
                    <span className="font-medium text-ink">{s.label}</span>
                    <span className="text-xs text-ink-muted">{s.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {photos.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {photos.map((p) => (
              <span key={p.url} className="relative aspect-square overflow-hidden rounded-xl bg-surface-page">
                {p.file.type.startsWith("video/") ? (
                  <video src={p.url} className="size-full object-cover" muted />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.url} alt={p.file.name} className="size-full object-cover" />
                )}
                <button type="button" aria-label={`Remove ${p.file.name}`} onClick={() => removePhoto(p.url)} className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white">
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button type="button" className={tool} aria-label="Add photos or videos" title={as === "dang" ? "Photos post only as yourself" : "Add photos or videos"} disabled={as === "dang" || photos.length >= MAX_PHOTOS} onClick={() => filePick.current?.click()}>
            <ImageIcon className="size-[18px]" />
          </button>
          <button type="button" className={tool} aria-label="Mention someone" onClick={() => insert(/\s$|^$/.test(text.slice(0, caret)) ? "@" : " @", caret)}>
            <AtSign className="size-[18px]" />
          </button>
          <button type="button" className={tool} aria-label="Add a hashtag" onClick={() => insert(/\s$|^$/.test(text.slice(0, caret)) ? "#" : " #", caret)}>
            <Hash className="size-[18px]" />
          </button>
          <span className="relative">
            <button type="button" className={tool} aria-label="Add an emoji" aria-expanded={emoji} onClick={() => setEmoji((v) => !v)}>
              <Smile className="size-[18px]" />
            </button>
            <Popover open={emoji} onClose={() => setEmoji(false)} className="bottom-12 left-0 flex gap-1 p-2">
              {EMOJI.map((e) => (
                <button
                  key={e}
                  type="button"
                  className="rounded-lg p-1.5 text-lg hover:bg-surface-page"
                  onClick={() => {
                    insert(e, caret);
                    setEmoji(false);
                  }}
                >
                  {e}
                </button>
              ))}
            </Popover>
          </span>
          <span className={cn("ml-auto text-xs", text.length > max * 0.9 ? "text-danger" : "text-ink-subtle")}>
            {text.length}/{max}
          </span>
          <input ref={filePick} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
        </div>
        {as === "dang" && <p className="text-xs text-ink-subtle">Posts from DANG are text only and go live straight away.</p>}

        {as === "me" && (
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-surface-page px-4 py-3">
            <span>
              <span className="block text-sm font-medium text-ink">Post anonymously</span>
              <span className="block text-xs text-ink-muted">Your identity is hidden from other sisters. A moderator approves it first.</span>
            </span>
            <Switch checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} aria-label="Post anonymously" />
          </label>
        )}
      </div>
    </Dialog>
  );
}
