"use client";

import type { LucideIcon } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

export interface RoomMenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  tone?: "danger";
  disabled?: boolean;
  onSelect: () => void;
}

interface RoomMenuProps {
  items: RoomMenuItem[];
  label: string;
  children: ReactNode;
  theme?: "light" | "dark";
  /** Which side of the trigger the menu opens on. */
  placement?: "top" | "bottom";
  align?: "start" | "end";
  triggerClassName?: string;
}

interface Pos {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

/**
 * Dropdown that positions itself with `position: fixed` from the trigger's rect, so it
 * is never clipped by the scrollable panels / grids it sits inside. Used by the live
 * room (dark) and the session cards (light).
 */
export function RoomMenu({
  items,
  label,
  children,
  theme = "light",
  placement = "bottom",
  align = "end",
  triggerClassName,
}: RoomMenuProps) {
  const [pos, setPos] = useState<Pos | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") close();
    };
    const onDown = (e: MouseEvent): void => {
      const t = e.target as Node;
      if (btn.current?.contains(t)) return;
      if ((t as HTMLElement).closest?.("[data-room-menu]")) return;
      close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [pos, close]);

  const toggle = (): void => {
    if (pos) return close();
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const next: Pos = {};
    if (placement === "top") next.bottom = window.innerHeight - r.top + 8;
    else next.top = r.bottom + 6;
    if (align === "end") next.right = Math.max(8, window.innerWidth - r.right);
    else next.left = Math.max(8, r.left);
    setPos(next);
  };

  const dark = theme === "dark";
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={pos !== null}
        onClick={toggle}
        className={triggerClassName}
      >
        {children}
      </button>
      {pos && (
        <div
          data-room-menu
          role="menu"
          style={{ position: "fixed", ...pos }}
          className={cn(
            "z-[60] min-w-44 overflow-hidden rounded-lg border py-1 shadow-xl",
            dark
              ? "border-white/10 bg-[#161B26] text-white"
              : "border-line bg-white text-ink"
          )}
        >
          {items.map(
            ({ id, label: text, icon: Icon, tone, disabled, onSelect }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                disabled={disabled}
                onClick={() => {
                  close();
                  onSelect();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm disabled:opacity-40",
                  tone === "danger" ? "text-danger" : "",
                  dark ? "hover:bg-white/10" : "hover:bg-surface-page"
                )}
              >
                {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
                {text}
              </button>
            )
          )}
        </div>
      )}
    </>
  );
}
