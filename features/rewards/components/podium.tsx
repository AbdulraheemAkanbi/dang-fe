import { useId, type CSSProperties } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { LeaderEntry } from "../types";

/**
 * Top-3 podium. Everything is laid out on the design's 1440×770 artboard:
 * the blocks, rays and doodles are one SVG, and the avatars/labels are HTML
 * positioned in the same coordinate space (as percentages), with text sized in
 * container units so the whole thing scales together.
 */
const W = 1440;
const H = 770;

/** Centre-anchored absolute position on the artboard. */
function at(x: number, y: number): CSSProperties {
  return { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, transform: "translate(-50%, -50%)" };
}
/** Size in container-width units so it scales with the podium. */
const cw = (px: number) => `${(px / W) * 100}cqw`;

interface Place {
  avatar: { x: number; y: number; d: number };
  ring: [string, string];
  chip: { x: number; y: number; size: number; colors: [string, string] };
  name: { x: number; y: number; size: number };
  pill: { x: number; y: number; w: number; h: number; size: number };
}

const PLACES: Record<1 | 2 | 3, Place> = {
  1: {
    avatar: { x: 720, y: 160, d: 236 },
    ring: ["#f6d66f", "#c88a20"],
    chip: { x: 722, y: 272, size: 58, colors: ["#f2cf5b", "#d49a28"] },
    name: { x: 721, y: 420, size: 37 },
    pill: { x: 721, y: 498, w: 117, h: 62, size: 25 },
  },
  2: {
    avatar: { x: 380, y: 340, d: 192 },
    ring: ["#e3e7ee", "#a7aebb"],
    chip: { x: 370, y: 434, size: 46, colors: ["#c9ced8", "#9da4b1"] },
    name: { x: 368, y: 537, size: 35 },
    pill: { x: 382, y: 607, w: 117, h: 62, size: 25 },
  },
  3: {
    avatar: { x: 1059, y: 376, d: 192 },
    ring: ["#f2a77c", "#cf6f3f"],
    chip: { x: 1057, y: 467, size: 46, colors: ["#f0a15a", "#d9772e"] },
    name: { x: 1043, y: 549, size: 35 },
    pill: { x: 1028, y: 616, w: 117, h: 62, size: 25 },
  },
};

function Seat({ entry, place }: { entry: LeaderEntry; place: 1 | 2 | 3 }) {
  const p = PLACES[place];
  const ring = cw(p.avatar.d * 0.045);
  return (
    <>
      <div
        className="absolute rounded-full shadow-[0_10px_24px_rgb(0_0_0/0.18)]"
        style={{ ...at(p.avatar.x, p.avatar.y), width: cw(p.avatar.d), height: cw(p.avatar.d), padding: ring, background: `linear-gradient(160deg, ${p.ring[0]}, ${p.ring[1]})` }}
      >
        {entry.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.avatarUrl} alt="" className="size-full rounded-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700" style={{ fontSize: cw(p.avatar.d * 0.3) }}>
            {entry.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </span>
        )}
      </div>
      <span
        aria-hidden
        className="absolute flex items-center justify-center text-white shadow-[0_4px_8px_rgb(0_0_0/0.15)]"
        style={{
          ...at(p.chip.x, p.chip.y),
          width: cw(p.chip.size),
          height: cw(p.chip.size),
          borderRadius: cw(p.chip.size * 0.2),
          fontSize: cw(p.chip.size * 0.55),
          background: `linear-gradient(180deg, ${p.chip.colors[0]}, ${p.chip.colors[1]})`,
        }}
      >
        {place}
      </span>
      <p className="absolute max-w-[24%] truncate whitespace-nowrap text-center font-medium text-white" style={{ ...at(p.name.x, p.name.y), fontSize: cw(p.name.size) }}>
        {entry.name}
      </p>
      <p
        className="absolute flex items-center justify-center rounded-full bg-white font-semibold text-black"
        style={{ ...at(p.pill.x, p.pill.y), minWidth: cw(p.pill.w), height: cw(p.pill.h), paddingInline: cw(18), fontSize: cw(p.pill.size) }}
      >
        {entry.points}
      </p>
    </>
  );
}

function Artwork() {
  const id = useId().replace(/:/g, "");
  const front = `${id}-front`;
  const top = `${id}-top`;
  const ray = `${id}-ray`;
  const shadow = `${id}-shadow`;
  const rays = [-62, -40, -18, 18, 40, 62];
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" fill="none">
      <defs>
        <linearGradient id={front} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f1b0f2" />
          <stop offset="55%" stopColor="#e283e8" />
          <stop offset="100%" stopColor="#b44fcb" />
        </linearGradient>
        <linearGradient id={top} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d77ee0" />
          <stop offset="100%" stopColor="#f2b7f3" />
        </linearGradient>
        <radialGradient id={ray} cx="720" cy="170" r="560" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#d9d9de" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <filter id={shadow} x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      {/* Light rays behind the winner */}
      {rays.map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const len = 560;
        const spread = 0.07;
        const x1 = 720 + Math.sin(rad - spread) * len;
        const y1 = 170 - Math.cos(rad - spread) * len * 0.55;
        const x2 = 720 + Math.sin(rad + spread) * len;
        const y2 = 170 - Math.cos(rad + spread) * len * 0.55;
        return <path key={deg} d={`M720 170 L${x1} ${y1} L${x2} ${y2} Z`} fill={`url(#${ray})`} />;
      })}
      <path d="M720 170 L330 255 L345 300 Z M720 170 L1110 255 L1095 300 Z" fill={`url(#${ray})`} />

      {/* Doodles */}
      <path d="M95 35 C 150 75, 200 110, 215 150 C 230 195, 175 215, 150 190 C 125 160, 160 120, 210 140 C 255 160, 290 210, 318 265" stroke="#d9ebb0" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M1238 300 C 1300 290, 1325 240, 1300 205 C 1275 172, 1215 180, 1195 222 C 1178 262, 1225 285, 1255 262 C 1282 240, 1268 200, 1232 200 C 1190 202, 1150 240, 1112 278"
        stroke="#f4cfd8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M1108 242 L1110 280 L1148 276" stroke="#f4cfd8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M752 30 C 765 5, 795 2, 790 22 C 786 40, 765 34, 772 18 M806 40 L842 10 M818 60 L858 40 M826 86 L866 84" stroke="#f4cb63" strokeWidth="3.5" strokeLinecap="round" />

      {/* Crown */}
      <path d="M688 54 L692 14 L709 33 L722 4 L735 33 L752 14 L756 54 Z" fill="#f4c949" />
      <circle cx="692" cy="14" r="4" fill="#f4c949" />
      <circle cx="722" cy="4" r="4" fill="#f4c949" />
      <circle cx="752" cy="14" r="4" fill="#f4c949" />
      <rect x="688" y="51" width="68" height="9" rx="3" fill="#e7b334" />

      {/* Ground shadow */}
      <ellipse cx="720" cy="738" rx="470" ry="12" fill="#000" opacity="0.22" filter={`url(#${shadow})`} />

      {/* Left (2nd) block */}
      <path d="M185 457 L330 410 L540 410 L530 457 Z" fill={`url(#${top})`} />
      <path d="M185 457 L530 457 L600 728 L248 728 Z" fill={`url(#${front})`} />

      {/* Right (3rd) block */}
      <path d="M905 497 L905 462 L1135 462 L1252 497 Z" fill={`url(#${top})`} />
      <path d="M905 497 L1252 497 L1190 728 L860 728 Z" fill={`url(#${front})`} />

      {/* Centre (1st) block, drawn last so it overlaps both */}
      <path d="M497 322 L590 228 L832 228 L945 322 Z" fill={`url(#${top})`} />
      <path d="M497 322 L945 322 L860 730 L597 730 Z" fill={`url(#${front})`} />
      <path d="M497 322 L945 322" stroke="#f7c9f7" strokeWidth="3" />
    </svg>
  );
}

export function Podium({ top, className }: { top: LeaderEntry[] | undefined; className?: string }) {
  if (!top) return <Skeleton className={cn("aspect-[1440/770] w-full", className)} />;
  const [first, second, third] = top;
  return (
    <div
      role="img"
      aria-label={top.map((e, i) => `${i + 1}. ${e.name}, ${e.points} points`).join("; ") || "No leaders yet"}
      className={cn("relative aspect-[1440/770] w-full overflow-hidden [container-type:inline-size]", className)}
    >
      <Artwork />
      {second && <Seat entry={second} place={2} />}
      {third && <Seat entry={third} place={3} />}
      {first && <Seat entry={first} place={1} />}
    </div>
  );
}
