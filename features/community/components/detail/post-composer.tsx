"use client";

import { AtSign, Camera, Hash, ImageIcon, Paperclip, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { CURRENT_ADMIN } from "@/config/current-admin";
import { cn } from "@/lib/cn";
import { createId } from "@/lib/id";
import { useToastStore } from "@/stores/toast-store";
import { useComposerSuggestions, useCreatePost } from "../../hooks/use-community";
import type { PostAttachment } from "../../type";

const MAX_BODY = 2000;
const MAX_IMAGES = 4;
const MAX_FILES = 3;
const MAX_BYTES = 10 * 1024 * 1024;

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** The @ or # word the caret is in, if any. */
function tokenAt(text: string, caret: number): { kind: "@" | "#"; query: string; start: number } | null {
  const m = /(^|\s)([@#])(\w*)$/.exec(text.slice(0, caret));
  if (!m) return null;
  return { kind: m[2] as "@" | "#", query: m[3] ?? "", start: caret - (m[3]?.length ?? 0) - 1 };
}

function ToolButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full bg-surface-page text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-500 disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Webcam snapshot. The in-app browser blocks the camera; Chrome and Safari allow it after a prompt. */
function CameraDialog({ open, onClose, onShot, onFallback }: { open: boolean; onClose: () => void; onShot: (dataUrl: string) => void; onFallback: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setError("The camera isn’t available here. Allow camera access, or choose a photo instead."));
    if (!navigator.mediaDevices) queueMicrotask(() => setError("This browser can’t open the camera. Choose a photo instead."));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      setError(null);
    };
  }, [open]);

  const shoot = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    onShot(canvas.toDataURL("image/jpeg", 0.88));
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} label="Take a photo" placement="center" className="w-full max-w-[560px]">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-lg font-medium">Take a photo</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="p-5">
        {error ? (
          <p className="rounded-lg bg-warning-soft px-4 py-3 text-sm text-[#9a6b12]">{error}</p>
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full rounded-lg bg-black object-cover" />
        )}
        <div className="mt-4 flex justify-end gap-3">
          <Button
            variant="outline"
            onClick={() => {
              onClose();
              onFallback();
            }}
          >
            Choose a photo instead
          </Button>
          {!error && <Button onClick={shoot}>Take photo</Button>}
        </div>
      </div>
    </Dialog>
  );
}

export function PostComposer({ spaceId }: { spaceId: string }) {
  const create = useCreatePost(spaceId);
  const toast = useToastStore((s) => s.push);
  const suggestions = useComposerSuggestions(spaceId);
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [files, setFiles] = useState<PostAttachment[]>([]);
  const [token, setToken] = useState<ReturnType<typeof tokenAt>>(null);
  const [active, setActive] = useState(0);
  const [camera, setCamera] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const q = token?.query.toLowerCase() ?? "";
  const options =
    token?.kind === "@"
      ? (suggestions.data?.people ?? [])
          .filter((p) => !q || p.name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q))
          .slice(0, 6)
          .map((p) => {
            // Usernames are stored with or without the leading "@".
            const handle = `@${p.username.replace(/^@/, "")}`;
            return { key: p.id, insert: handle, label: p.name, sub: handle, avatar: p.avatarUrl };
          })
      : token?.kind === "#"
        ? (suggestions.data?.tags ?? [])
            .filter((t) => !q || t.slice(1).toLowerCase().includes(q))
            .slice(0, 6)
            .map((t) => ({ key: t, insert: t, label: t, sub: "", avatar: undefined }))
        : [];
  const open = token !== null && options.length > 0;

  const syncToken = (el: HTMLTextAreaElement) => {
    setToken(tokenAt(el.value, el.selectionStart));
    setActive(0);
  };

  const insert = (text: string) => {
    const el = textRef.current;
    if (!el || !token) return;
    const caret = el.selectionStart;
    const next = `${body.slice(0, token.start)}${text} ${body.slice(caret)}`;
    setBody(next);
    setToken(null);
    const pos = token.start + text.length + 1;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  };

  /** The @ and # buttons type the trigger at the caret and open the suggestions. */
  const startToken = (kind: "@" | "#") => {
    const el = textRef.current;
    if (!el) return;
    const caret = el.selectionStart ?? body.length;
    const before = body.slice(0, caret);
    const lead = before && !/\s$/.test(before) ? " " : "";
    const next = `${before}${lead}${kind}${body.slice(caret)}`;
    const pos = caret + lead.length + 1;
    setBody(next);
    setToken({ kind, query: "", start: pos - 1 });
    setActive(0);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  };

  const addImages = async (list: FileList | null) => {
    const picked = [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
    const room = MAX_IMAGES - images.length;
    if (picked.length > room) toast({ tone: "warning", title: `Up to ${MAX_IMAGES} photos per post`, description: room ? `Only the first ${room} were added.` : "Remove one to add another." });
    const ok = picked.slice(0, Math.max(0, room)).filter((f) => f.size <= MAX_BYTES);
    if (ok.length < Math.min(picked.length, room)) toast({ tone: "error", title: "A photo was too large", description: "Keep each photo under 10 MB." });
    const urls = await Promise.all(ok.map(readAsDataUrl));
    setImages((xs) => [...xs, ...urls].slice(0, MAX_IMAGES));
  };

  const addFiles = async (list: FileList | null) => {
    const picked = [...(list ?? [])];
    const room = MAX_FILES - files.length;
    if (picked.length > room) toast({ tone: "warning", title: `Up to ${MAX_FILES} attachments per post` });
    const ok = picked.slice(0, Math.max(0, room)).filter((f) => f.size <= MAX_BYTES);
    if (ok.length < Math.min(picked.length, room)) toast({ tone: "error", title: "A file was too large", description: "Keep each file under 10 MB." });
    const added = await Promise.all(ok.map(async (f) => ({ id: createId(), name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), url: await readAsDataUrl(f) })));
    setFiles((xs) => [...xs, ...added]);
  };

  const empty = !body.trim() && images.length === 0 && files.length === 0;
  const tooLong = body.length > MAX_BODY;

  const submit = () => {
    if (empty || tooLong || create.isPending) return;
    create.mutate(
      { body, images, attachments: files },
      {
        onSuccess: () => {
          setBody("");
          setImages([]);
          setFiles([]);
          setToken(null);
          toast({ tone: "success", title: "Post published" });
        },
        onError: () => toast({ tone: "error", title: "Couldn’t publish the post", description: "Please try again." }),
      }
    );
  };

  return (
    <Card className="p-5">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-start gap-4"
      >
        <Avatar name={CURRENT_ADMIN.name} src={CURRENT_ADMIN.avatarUrl} className="size-12" />
        <div className="relative min-w-0 flex-1">
          <textarea
            ref={textRef}
            aria-label="Write a post"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? "composer-suggestions" : undefined}
            aria-activedescendant={open ? `composer-opt-${active}` : undefined}
            placeholder="Send updates on this space…"
            rows={2}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              syncToken(e.target);
            }}
            onClick={(e) => syncToken(e.currentTarget)}
            onKeyUp={(e) => {
              if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) syncToken(e.currentTarget);
            }}
            onKeyDown={(e) => {
              if (open) {
                if (e.key === "ArrowDown") setActive((i) => Math.min(options.length - 1, i + 1));
                else if (e.key === "ArrowUp") setActive((i) => Math.max(0, i - 1));
                else if (e.key === "Enter" || e.key === "Tab") {
                  const o = options[active];
                  if (o) insert(o.insert);
                } else if (e.key === "Escape") setToken(null);
                else return;
                e.preventDefault();
              } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
            onBlur={() => setTimeout(() => setToken(null), 150)}
            className="w-full resize-none bg-transparent py-2 text-lg placeholder:text-ink-subtle focus:outline-none"
          />
          {open && (
            <ul id="composer-suggestions" role="listbox" aria-label={token?.kind === "@" ? "People" : "Hashtags"} className="absolute left-0 top-full z-20 mt-1 w-72 overflow-hidden rounded-xl border border-line bg-white p-1 shadow-lg">
              {options.map((o, i) => (
                <li
                  key={o.key}
                  id={`composer-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insert(o.insert);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2", i === active && "bg-brand-50")}
                >
                  {token?.kind === "@" ? (
                    <Avatar name={o.label} src={o.avatar} className="size-7" />
                  ) : (
                    <Hash className="size-4 text-brand-500" aria-hidden />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-ink">{token?.kind === "#" ? o.label.slice(1) : o.label}</span>
                    {o.sub && <span className="block text-xs text-ink-subtle">{o.sub}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {images.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {images.map((src, i) => (
                <span key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${i + 1}`} className="size-20 rounded-lg border border-line object-cover" />
                  <button type="button" onClick={() => setImages((xs) => xs.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`} className="absolute -right-1.5 -top-1.5 rounded-full bg-ink p-0.5 text-white">
                    <X className="size-3" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
          )}
          {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {files.map((f) => (
                <span key={f.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] text-ink">
                  <Paperclip className="size-3.5" aria-hidden />
                  <span className="max-w-[180px] truncate">{f.name}</span>
                  <span className="text-xs text-ink-subtle">{f.sizeKb >= 1024 ? `${(f.sizeKb / 1024).toFixed(1)} MB` : `${f.sizeKb} KB`}</span>
                  <button type="button" onClick={() => setFiles((xs) => xs.filter((x) => x.id !== f.id))} aria-label={`Remove ${f.name}`} className="-mr-1 rounded-full p-0.5 hover:bg-black/5">
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <ToolButton label="Add photos" onClick={() => imageRef.current?.click()} disabled={images.length >= MAX_IMAGES}>
              <ImageIcon className="size-5" aria-hidden />
            </ToolButton>
            <ToolButton label="Take a photo" onClick={() => setCamera(true)} disabled={images.length >= MAX_IMAGES}>
              <Camera className="size-5" aria-hidden />
            </ToolButton>
            <ToolButton label="Mention someone" onClick={() => startToken("@")}>
              <AtSign className="size-5" aria-hidden />
            </ToolButton>
            <ToolButton label="Add a hashtag" onClick={() => startToken("#")}>
              <Hash className="size-5" aria-hidden />
            </ToolButton>
            <ToolButton label="Attach a file" onClick={() => fileRef.current?.click()} disabled={files.length >= MAX_FILES}>
              <Paperclip className="size-5" aria-hidden />
            </ToolButton>
            <span className={cn("ml-auto text-xs", tooLong ? "text-danger" : "text-ink-subtle", body.length < MAX_BODY - 200 && "invisible")}>
              {body.length} / {MAX_BODY}
            </span>
            <Button type="submit" size="lg" loading={create.isPending} disabled={empty || tooLong} className="rounded-full px-8 text-base">
              Post
            </Button>
          </div>
        </div>
        <input ref={imageRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void addImages(e.target.files); e.target.value = ""; }} />
        <input ref={fileRef} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
      </form>
      <CameraDialog open={camera} onClose={() => setCamera(false)} onShot={(url) => setImages((xs) => [...xs, url].slice(0, MAX_IMAGES))} onFallback={() => imageRef.current?.click()} />
    </Card>
  );
}

/** Post text with @mentions and #hashtags highlighted. */
export function RichPostBody({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/([@#]\w+)/g);
  return (
    <p className={cn("whitespace-pre-line text-sm leading-6", className)}>
      {parts.map((p, i) =>
        /^[@#]\w+$/.test(p) ? (
          <span key={i} className="font-medium text-brand-500">
            {p}
          </span>
        ) : (
          p
        )
      )}
    </p>
  );
}
