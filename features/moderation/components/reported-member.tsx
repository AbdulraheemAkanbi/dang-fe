"use client";

import { ArrowRight, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/ui/avatar";
import { PlanBadge } from "@/features/members/components/shared";
import { cn } from "@/lib/cn";
import type { ReportRow } from "../types";
import { dateLong } from "./shared";

const CARD_W = 400;
const STRIKE_WORD = ["", "once", "twice"];

/** Strikes before the third automatic suspension. */
function strikeNote(n: number): string | null {
  if (n <= 0) return null;
  if (n >= 3) return `Warned ${n} times. Her next upheld report suspends her automatically.`;
  return `Warned ${STRIKE_WORD[n]}. ${n === 2 ? "A third action suspends" : "Two more actions suspend"} her automatically.`;
}

/**
 * The reported member in the Reports table: avatar, name (links to the profile), handle and strikes.
 * Hovering or focusing the name opens a card with her record and an "Open her profile" button.
 */
export function ReportedMember({ report }: { report: ReportRow }) {
  const { author, record } = report;
  const href = author.memberId ? `/members/${author.memberId}` : null;
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardId = useId();

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const box = anchor.current?.getBoundingClientRect();
      if (!box) return;
      const left = Math.min(Math.max(16, box.left), window.innerWidth - CARD_W - 16);
      // Open below, or above when there isn't room.
      const below = box.bottom + 8;
      const top = below + 330 > window.innerHeight ? Math.max(16, box.top - 338) : below;
      setPos({ top, left });
      setOpen(true);
    }, 180);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const note = strikeNote(record.strikes);

  return (
    <span className="flex min-w-[210px] items-center gap-3">
      <Avatar name={author.name} src={author.avatarUrl} className="size-10 shrink-0" />
      <span className="min-w-0" ref={anchor} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
        {href ? (
          <Link href={href} aria-describedby={open ? cardId : undefined} className="block truncate text-[15px] font-medium text-brand-500 hover:underline">
            {author.name}
          </Link>
        ) : (
          <span className="block truncate text-[15px] font-medium text-ink">{author.name}</span>
        )}
        <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-subtle">
          {author.handle && <span className="truncate">@{author.handle}</span>}
          {record.strikes > 0 && (
            <span className="font-medium text-[#c2701f]">
              <span aria-hidden>• </span>
              {record.strikes} {record.strikes === 1 ? "strike" : "strikes"}
            </span>
          )}
        </span>
      </span>
      {href && (
        <Link href={href} aria-label={`Open ${author.name}’s profile`} className="ml-auto shrink-0 rounded-md p-1 text-ink-muted hover:bg-black/5 hover:text-brand-500">
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}

      {open &&
        pos &&
        createPortal(
          <div
            id={cardId}
            role="tooltip"
            onMouseEnter={show}
            onMouseLeave={hide}
            style={{ top: pos.top, left: pos.left, width: CARD_W }}
            className="fixed z-50 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_12px_40px_rgba(16,24,40,0.14)]"
          >
            <div className="flex items-center gap-4 p-5">
              <Avatar name={author.name} src={author.avatarUrl} className="size-16 shrink-0" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-lg font-medium text-ink">{author.name}</span>
                  {author.plan && <PlanBadge plan={author.plan} upper />}
                </div>
                <p className="mt-0.5 text-sm text-ink-subtle">
                  {author.handle ? `@${author.handle}` : "No handle"}
                  {author.since && ` · joined ${dateLong(author.since)}`}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-4 divide-x divide-line px-5 pb-4">
              {(
                [
                  ["Strikes", record.strikes],
                  ["Reports", record.reports],
                  ["Posts", record.posts],
                  ["Spaces", record.spaces],
                ] as const
              ).map(([label, value], i) => (
                <div key={label} className={cn(i > 0 && "pl-4")}>
                  <dd className={cn("text-xl font-medium", label === "Strikes" && value > 0 ? "text-danger" : "text-ink")}>{value}</dd>
                  <dt className="mt-1 text-xs text-ink-subtle">{label}</dt>
                </div>
              ))}
            </dl>
            {note && (
              <p className="flex items-center gap-2 bg-[#fdf6e3] px-5 py-3 text-sm text-[#a86412]">
                <ShieldAlert className="size-4 shrink-0" aria-hidden />
                {note}
              </p>
            )}
            {href && (
              <div className="p-5 pt-4">
                <Link
                  href={href}
                  className="flex h-11 w-full items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-700"
                >
                  Open her profile
                </Link>
              </div>
            )}
          </div>,
          document.body
        )}
    </span>
  );
}
