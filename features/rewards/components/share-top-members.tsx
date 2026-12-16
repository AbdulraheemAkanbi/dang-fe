"use client";

import { BadgeCheck, MessageCircle, Send, Share2, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import type { LeaderEntry } from "../types";
import { Podium } from "./podium";
import { ShareCard, renderPng } from "./share-card";

type Platform = "instagram" | "facebook" | "telegram" | "whatsapp" | "x";

interface Period {
  month: string;
  year: string;
  /** "2026-10", used in the public link. */
  slug: string;
}

function currentPeriod(): Period {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "Africa/Lagos",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  const num = new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(new Date());
  return { month: p.month ?? "", year: p.year ?? "", slug: `${p.year}-${num}` };
}

/** Caption HTML → plain text for the share intents. */
function plainText(html: string): string {
  const el = document.createElement("div");
  el.innerHTML = html
    .replace(/<\/(p|li|h1|h2)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n");
  return (el.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

const enc = encodeURIComponent;

/** Web share intents. Instagram has none, so it shares/downloads the image instead. */
const INTENT: Record<
  Exclude<Platform, "instagram">,
  (url: string, text: string) => string
> = {
  facebook: (url) => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
  telegram: (url, text) =>
    `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
  whatsapp: (url, text) => `https://wa.me/?text=${enc(`${text}\n${url}`)}`,
  x: (url, text) =>
    `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`,
};

/* ---------------- Brand marks (lucide has no brand icons) ---------------- */

function InstagramMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-3.5"
      fill="none"
      stroke="#e1306c"
      strokeWidth="2.4"
      aria-hidden
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="0.6" fill="#e1306c" />
    </svg>
  );
}
function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="#1877f2" aria-hidden>
      <path d="M15.1 5.3H17V2.1A26 26 0 0 0 14.3 2c-2.7 0-4.6 1.7-4.6 4.7v2.6H6.6v3.6h3.1V22h3.7v-9.1h3l.5-3.6h-3.5V7.1c0-1 .3-1.8 1.7-1.8z" />
    </svg>
  );
}
function XMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-3" fill="#000" aria-hidden>
      <path d="M18.2 2.3h3.3l-7.2 8.2 8.5 11.3h-6.6l-5.2-6.8-6 6.8H1.7l7.7-8.8L1.3 2.3h6.8l4.7 6.2zm-1.2 17.5h1.9L7.1 4.1H5.1z" />
    </svg>
  );
}

const PLATFORMS: ReadonlyArray<{
  id: Platform;
  label: string;
  pill: string;
  mark: ReactNode;
}> = [
  {
    id: "instagram",
    label: "Instagram",
    pill: "bg-gradient-to-r from-[#e1306c] to-[#f77a6a]",
    mark: <InstagramMark />,
  },
  {
    id: "facebook",
    label: "Facebook",
    pill: "bg-gradient-to-r from-[#3b6fd8] to-[#93b2ee]",
    mark: <FacebookMark />,
  },
  {
    id: "telegram",
    label: "Telegram",
    pill: "bg-gradient-to-r from-[#229ed9] to-[#8fd0f0]",
    mark: (
      <Send
        className="size-3 -translate-x-px fill-[#229ed9] text-[#229ed9]"
        aria-hidden
      />
    ),
  },
  {
    id: "whatsapp",
    label: "Whatsapp",
    pill: "bg-gradient-to-r from-[#1fb855] to-[#8fe0a5]",
    mark: (
      <MessageCircle
        className="size-3.5 text-[#1fb855]"
        strokeWidth={2.6}
        aria-hidden
      />
    ),
  },
  { id: "x", label: "X", pill: "bg-black", mark: <XMark /> },
];
const LABEL = Object.fromEntries(
  PLATFORMS.map((p) => [p.id, p.label]),
) as Record<Platform, string>;

/* ---------------- Share flow ---------------- */

export function ShareTopMembersButton({
  top,
  className,
}: {
  top: LeaderEntry[] | undefined;
  className?: string;
}) {
  const toast = useToastStore((s) => s.push);
  const leaders = top?.slice(0, 3) ?? [];
  const shareHintId = useId();
  const [period, setPeriod] = useState<Period | null>(null);
  const [step, setStep] = useState<"compose" | "done">("compose");
  const [caption, setCaption] = useState("");
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [sharedTo, setSharedTo] = useState<Platform | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const link = period
    ? `${typeof window === "undefined" ? "" : window.location.origin}/share/leaders/${period.slug}`
    : "";

  const open = () => {
    setPeriod(currentPeriod());
    setStep("compose");
    setCaption("");
    setPlatform(null);
    setCopied(false);
  };
  const close = () => setPeriod(null);

  const shareText = () =>
    plainText(caption) ||
    `Top 3 DANG members of ${period?.month}: ${leaders.map((e, i) => `${i + 1}. ${e.name} (${e.points} pts)`).join(", ")}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        tone: "error",
        title: "Couldn’t copy the link",
        description: "Select it and copy it manually.",
      });
    }
  };

  const share = async () => {
    if (!platform || !period) return;
    const text = shareText();
    if (platform !== "instagram") {
      window.open(
        INTENT[platform](link, text),
        "_blank",
        "noopener,noreferrer,width=640,height=640",
      );
      setSharedTo(platform);
      setStep("done");
      return;
    }
    // Instagram: hand the image to the system share sheet, else download it and copy the caption.
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const blob = await renderPng(cardRef.current);
      const file = new File([blob], `dang-top-members-${period.slug}.png`, {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
        await navigator.clipboard.writeText(text).catch(() => undefined);
        toast({
          tone: "info",
          title: "Image downloaded",
          description: "The caption is copied. Post both on Instagram.",
        });
      }
      setSharedTo("instagram");
      setStep("done");
    } catch (e) {
      // Closing the system share sheet rejects with AbortError; that isn't a failure.
      if (!(e instanceof DOMException && e.name === "AbortError"))
        toast({
          tone: "error",
          title: "Couldn’t prepare the image",
          description: "Please try again.",
        });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* The title sits on a wrapper: a disabled button gets no hover events, so its own title may not show. */}
      <span title={leaders.length === 0 ? "Nothing to share yet: nobody has earned points this month." : undefined} className="inline-flex">
        <button
          type="button"
          disabled={leaders.length === 0}
          onClick={open}
          aria-describedby={leaders.length === 0 ? shareHintId : undefined}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface-page disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          <Share2 className="size-4" aria-hidden /> Share
        </button>
        <span id={shareHintId} className="sr-only">
          Nobody has earned points this month yet.
        </span>
      </span>

      {/* One dialog for both steps: swapping two native <dialog>s fires their close events out of order. */}
      <Dialog
        open={period !== null}
        onClose={close}
        label={
          step === "compose" ? "Share Top 3 Leaders" : "Shared successfully"
        }
        placement="center"
        dismissible={!busy}
        className={cn(
          "w-full",
          step === "compose" ? "max-w-[600px]" : "max-w-[400px]",
        )}
      >
        {period && step === "compose" && (
          <>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-[15px] font-medium">Share Top 3 Leaders</h2>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="flex size-8 items-center justify-center rounded-full border border-line text-ink hover:bg-surface-page"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="max-h-[calc(100dvh-10rem)] overflow-y-auto">
              <Podium top={leaders} className="px-2 pt-3" />
              <div className="space-y-5 px-7 pb-6 pt-4">
                <div>
                  <p className="mb-2 text-[13px] font-medium">
                    Add a caption (optional)
                  </p>
                  <RichTextEditor
                    value={caption}
                    onChange={setCaption}
                    placeholder="Enter Description"
                    label="Caption"
                    contentClassName="min-h-[72px]"
                  />
                </div>
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium">
                    Share on:
                  </legend>
                  <div className="flex flex-wrap gap-2.5">
                    {PLATFORMS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={platform === p.id}
                        onClick={() => setPlatform(p.id)}
                        className={cn(
                          "inline-flex h-8 min-w-[76px] items-center gap-2 rounded-full py-1 pl-1 pr-4 text-xs font-medium text-white ring-offset-2 transition",
                          p.pill,
                          platform === p.id
                            ? "ring-2 ring-brand-500"
                            : "opacity-95 hover:opacity-100",
                        )}
                      >
                        <span className="flex size-6 items-center justify-center rounded-full bg-white">
                          {p.mark}
                        </span>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label
                    htmlFor="share-link"
                    className="mb-2 block text-[13px] font-medium"
                  >
                    Or copy link:
                  </label>
                  <div className="flex gap-3">
                    <input
                      id="share-link"
                      readOnly
                      value={link}
                      onFocus={(e) => e.currentTarget.select()}
                      className="h-9 min-w-0 flex-1 rounded-md bg-surface-page px-3 text-xs text-ink-muted outline-none focus:ring-2 focus:ring-brand-200"
                    />
                    <button
                      type="button"
                      onClick={copyLink}
                      className="h-9 rounded-md bg-black px-4 text-xs font-semibold uppercase text-white hover:bg-black/85"
                    >
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-line px-7 py-4">
              <Button
                variant="outline"
                size="lg"
                className="rounded-full border-0 bg-surface-page"
                onClick={close}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button
                variant="dark"
                size="lg"
                className="rounded-full"
                disabled={!platform}
                loading={busy}
                onClick={share}
              >
                Share
              </Button>
            </div>
            {/* The image Instagram gets; rendered off-screen so html-to-image can capture it. */}
            <div
              aria-hidden
              className="pointer-events-none fixed -left-[10000px] top-0"
            >
              <div ref={cardRef}>
                <ShareCard
                  top={leaders}
                  month={period.month}
                  year={period.year}
                />
              </div>
            </div>
          </>
        )}
        {step === "done" && (
          <div className="px-7 pb-6 pt-7 text-center">
            <BadgeCheck
              className="mx-auto size-12 fill-[#3aa35c] text-white"
              aria-hidden
            />
            <h2 className="mt-4 font-heading text-2xl font-medium">
              Shared Successfully!
            </h2>
            <p className="mx-auto mt-2 max-w-[260px] text-[13px] leading-5 text-ink-muted">
              {sharedTo === "instagram"
                ? "Your top 3 leaders image is ready to post on Instagram"
                : `Your top 3 leaders have been shared to ${sharedTo ? LABEL[sharedTo] : ""}`}
            </p>
            <div className="mt-8 flex items-center justify-end gap-4">
              <button
                type="button"
                onClick={() => {
                  setPlatform(null);
                  setStep("compose");
                }}
                className="text-[13px] font-medium text-ink hover:underline"
              >
                Share to another platform
              </button>
              <Button className="rounded-full px-6" onClick={close}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
