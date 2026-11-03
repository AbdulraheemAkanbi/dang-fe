"use client";

import { Crown } from "lucide-react";
import type { LeaderEntry } from "../types";
import { Podium } from "./podium";

/** Podium artboard columns that hold content (the blocks span x 185–1252 of 1440). */
const CROP = { x: 150, w: 1140 };

export function namesLine(top: LeaderEntry[]): string {
  const first = top.map((e) => e.name.split(" ")[0]);
  if (first.length < 2) return first.join("");
  return `${first.slice(0, -1).join(", ")} & ${first.at(-1)}`;
}

/** The shared image and link preview: podium artwork on top, a dark caption band below (music-share format). */
export function ShareCard({ top, month, year }: { top: LeaderEntry[]; month: string; year: string }) {
  return (
    <div className="w-[400px] overflow-hidden rounded-[22px] bg-[#35194a] font-sans text-white">
      <div className="relative h-[340px] overflow-hidden bg-gradient-to-b from-[#efeafe] via-[#f6ecfb] to-[#fbe7f8]">
        <p className="absolute left-5 top-4 font-heading leading-none text-[#35194a]">
          <span className="block text-[26px] font-bold uppercase tracking-tight">Leaders</span>
          <span className="block text-[13px] font-medium text-[#8a5aa6]">{month} {year}</span>
        </p>
        <div
          className="absolute bottom-0"
          style={{ width: `${(1440 / CROP.w) * 100}%`, left: `${(-CROP.x / CROP.w) * 100}%` }}
        >
          <Podium top={top} />
        </div>
      </div>
      <div className="flex items-center gap-4 px-6 py-5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-[22px] font-bold leading-tight">Top Members of {month}</p>
          <p className="mt-0.5 truncate text-[17px] text-white/90">{namesLine(top)}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[15px] font-semibold text-white/45">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dang-logo 1.png" alt="Dang!" className="h-[18px] w-auto brightness-0 invert" />
            <span>leaderboard</span>
          </p>
        </div>
        <span className="relative flex size-[58px] shrink-0 items-center justify-center">
          <svg aria-hidden viewBox="0 0 58 58" className="absolute inset-0 size-full -rotate-90">
            <circle cx="29" cy="29" r="26" fill="none" stroke="rgb(255 255 255 / 0.3)" strokeWidth="3.5" />
            <circle cx="29" cy="29" r="26" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 26 * 0.72} 999`} />
          </svg>
          <Crown className="size-6 fill-[#f4c949] text-[#f4c949]" aria-hidden />
        </span>
      </div>
    </div>
  );
}

const SATOSHI_CSS = "https://api.fontshare.com/v2/css?f[]=satoshi@500,700&display=swap";

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/** Inline the first url() of each @font-face as a data URL (woff2 is listed first). */
async function inlineFontFaces(css: string, base: string): Promise<string> {
  const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
  const out = await Promise.all(
    faces.map(async (face) => {
      const url = face.match(/url\(['"]?([^'")]+)['"]?\)/)?.[1];
      if (!url) return "";
      const src = await toDataUrl(new URL(url, base).href);
      return face.replace(/src:[^;]+;/, `src: url(${src}) format('woff2');`);
    })
  );
  return out.join("\n");
}

let fontCss: Promise<string> | null = null;

/**
 * html-to-image can't read the cross-origin Satoshi stylesheet, so build the font CSS ourselves:
 * Satoshi from fontshare (CORS-enabled) plus the latin Inter faces from our own stylesheets.
 */
function fontEmbedCss(): Promise<string> {
  fontCss ??= (async () => {
    const own = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules]
          .filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule)
          .filter((r) => /^(U\+0-FF|U\+0000-00FF)\b/i.test(r.style.getPropertyValue("unicode-range").trim()))
          .map((r) => ({ css: r.cssText, base: sheet.href ?? location.href }));
      } catch {
        return []; // cross-origin sheet
      }
    });
    const satoshi = await (await fetch(SATOSHI_CSS)).text();
    const parts = await Promise.all([inlineFontFaces(satoshi, SATOSHI_CSS), ...own.map((r) => inlineFontFaces(r.css, r.base))]);
    return parts.join("\n");
  })().catch((e) => {
    fontCss = null;
    throw e;
  });
  return fontCss;
}

export async function renderPng(node: HTMLElement): Promise<Blob> {
  const { toBlob } = await import("html-to-image");
  // Fall back to system fonts rather than failing the export.
  const fontEmbedCSS = await fontEmbedCss().catch(() => "");
  const blob = await toBlob(node, { pixelRatio: 2, fontEmbedCSS, skipFonts: !fontEmbedCSS });
  if (!blob) throw new Error("Could not render the image");
  return blob;
}
