"use client";

import { ArrowLeft, BarChart3, Bookmark, Briefcase, MessageCircle, Play, Wallet, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { FOUNDER, TYPE_LABEL } from "../data/mock";
import type { ContentType } from "../types";
import { TYPE_STYLE } from "./shared";

export interface PreviewData {
  type: ContentType;
  title: string;
  durationLabel: string;
  coverUrl?: string;
  /** HTML (description or article). */
  body: string;
  newBadge: boolean;
  replies: number;
  dateLabel: string;
}

const paragraphs = (html: string) =>
  html
    .split(/<\/p>|<br\s*\/?>/i)
    .map((p) => p.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim())
    .filter(Boolean);

function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="h-[600px] w-[300px] shrink-0 overflow-hidden rounded-[42px] border-[9px] border-ink bg-[#f2f2f4]">
      <div className="flex items-center justify-between px-6 pb-2 pt-3 text-[13px] font-semibold">
        <span>9:41</span>
        <span className="flex items-center gap-1" aria-hidden>
          <span className="h-2.5 w-4 rounded-sm bg-ink" />
        </span>
      </div>
      <div className="h-full overflow-hidden">{children}</div>
    </div>
  );
}

function Hero({ data, className }: { data: PreviewData; className?: string }) {
  const s = TYPE_STYLE[data.type];
  if (data.coverUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={data.coverUrl} alt="" className={cn("object-cover", className)} />;
  return (
    <div className={cn("flex items-center justify-center text-white", s.tile, className)}>
      <s.Icon className="size-8" aria-hidden />
    </div>
  );
}

const SPACES = [
  { name: "Business", Icon: Briefcase, cls: "bg-brand-500" },
  { name: "Career", Icon: BarChart3, cls: "bg-[#3f7d5e]" },
  { name: "Money", Icon: Wallet, cls: "bg-[#b5652b]" },
];

export function PreviewDialog({
  open,
  data,
  onClose,
  onPublish,
  publishLabel,
}: {
  open: boolean;
  data: PreviewData;
  onClose: () => void;
  onPublish?: () => void;
  publishLabel: string;
}) {
  const text = paragraphs(data.body);
  return (
    <Dialog open={open} onClose={onClose} label="Preview" placement="center" className="w-full max-w-[1050px]">
      <div className="flex max-h-[90vh] flex-col">
        <div className="flex items-start justify-between border-b border-line px-7 py-5">
          <div>
            <h2 className="font-heading text-xl font-medium">Preview</h2>
            <p className="text-sm text-ink-muted">What a member sees. Nothing here is editable.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close preview" className="rounded-md p-1 hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="flex flex-1 flex-wrap justify-center gap-10 overflow-y-auto bg-surface-page px-6 py-8">
          <figure className="text-center">
            <figcaption className="mb-4 text-sm text-ink-muted">On Dang Hub</figcaption>
            <Phone>
              <div className="px-4 text-left">
                <div className="mt-2 h-12 rounded-xl bg-white" />
                <p className="mt-10 text-lg font-medium">From {FOUNDER}</p>
                <div className="mt-3 flex overflow-hidden rounded-2xl bg-white">
                  <div className="flex-1 p-4">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-ink-muted">
                      {TYPE_LABEL[data.type]}
                      {data.newBadge && " • New"}
                    </p>
                    <p className="mt-1.5 line-clamp-3 text-[15px] leading-snug text-ink">{data.title || "Untitled"}</p>
                    {data.durationLabel && (
                      <span className="mt-3 inline-block rounded-lg bg-surface-page px-3 py-1 text-xs text-ink">{data.durationLabel}</span>
                    )}
                  </div>
                  <Hero data={data} className="w-[110px] shrink-0" />
                </div>
                <p className="mt-10 text-lg font-medium">Your spaces</p>
                <div className="mt-3 flex gap-2.5">
                  {SPACES.map(({ name, Icon, cls }) => (
                    <div key={name} className={cn("flex h-36 w-[120px] shrink-0 flex-col justify-between rounded-xl p-3 text-white", cls)}>
                      <span className="flex size-8 items-center justify-center rounded-lg bg-white/20">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span>
                        <span className="block text-sm">{name}</span>
                        <span className="block text-[10px] opacity-80">4 new posts</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Phone>
          </figure>

          <figure className="text-center">
            <figcaption className="mb-4 text-sm text-ink-muted">Opened</figcaption>
            <Phone>
              <div className="text-left">
                <div className="flex items-center justify-between px-4 py-2">
                  <ArrowLeft className="size-5" aria-hidden />
                  <Bookmark className="size-5" aria-hidden />
                </div>
                {data.type !== "read" && (
                  <div className="relative">
                    <Hero data={data} className="h-[190px] w-full" />
                    <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink">
                      <Play className="ml-0.5 size-5 fill-current" aria-hidden />
                    </span>
                  </div>
                )}
                <div className="px-5 pt-5">
                  <p className="text-xs text-ink-muted">
                    {TYPE_LABEL[data.type].toUpperCase()}
                    {data.durationLabel && ` • ${data.durationLabel}`} • {data.dateLabel}
                  </p>
                  <h3 className="mt-2 text-[22px] font-medium leading-tight">{data.title || "Untitled"}</h3>
                  <div className={cn("mt-3 space-y-2 overflow-hidden text-[13px] leading-6 text-ink-muted", data.type === "read" ? "max-h-[300px]" : "max-h-[130px]")}>
                    {text.length ? text.map((p, i) => <p key={i}>{p}</p>) : <p className="text-ink-subtle">No description yet.</p>}
                  </div>
                  <div className="mt-4 flex gap-2 border-t border-line pt-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium">
                      <Bookmark className="size-4" aria-hidden /> Save
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium">
                      <MessageCircle className="size-4" aria-hidden /> {data.replies} replies
                    </span>
                  </div>
                </div>
              </div>
            </Phone>
          </figure>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-7 py-5">
          <p className="text-sm text-ink-muted">There is no share button. Founder content cannot leave the app.</p>
          <div className="flex gap-3">
            <Button variant="outline" size="lg" onClick={onClose}>
              Keep editing
            </Button>
            {onPublish && (
              <Button variant="dark" size="lg" onClick={onPublish}>
                {publishLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
