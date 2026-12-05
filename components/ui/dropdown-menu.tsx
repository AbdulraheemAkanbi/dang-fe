"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  tone?: "default" | "danger";
  disabled?: boolean;
  /** Draw a separator above this item. */
  divider?: boolean;
  /** Small uppercase heading above this item, e.g. "Moderation". */
  section?: string;
  onSelect: () => void;
}

interface DropdownMenuProps {
  label: string;
  trigger: ReactNode;
  items: readonly DropdownMenuItem[];
  triggerClassName?: string;
  align?: "start" | "end";
  /** `dark` for dark surfaces such as the live studio. */
  theme?: "light" | "dark";
  width?: number;
}

const MENU_WIDTH = 192;
const ITEM_HEIGHT = 38;

export function DropdownMenu({
  label,
  trigger,
  items,
  triggerClassName,
  align = "end",
  theme = "light",
  width = MENU_WIDTH,
}: DropdownMenuProps) {
  const [position, setPosition] = useState<{
    top?: number;
    bottom?: number;
    left: number;
  } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const open = position !== null;

  const close = useCallback((returnFocus = false) => {
    setPosition(null);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  const toggle = () => {
    if (open) return close();
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = align === "end" ? rect.right - width : rect.left;
    // Open upwards when there isn't room below (e.g. toolbars at the bottom of the screen).
    const estimated = items.length * ITEM_HEIGHT + items.filter((i) => i.section).length * 26 + 16;
    const flip = rect.bottom + 6 + estimated > window.innerHeight && rect.top > estimated;
    setPosition({
      ...(flip ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
    });
  };

  useEffect(() => {
    if (!open) return;
    menuRef.current
      ?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')
      ?.focus();
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !buttonRef.current?.contains(t))
        close();
    };
    const onDismiss = () => close();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onDismiss);
    window.addEventListener("scroll", onDismiss, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onDismiss);
      window.removeEventListener("scroll", onDismiss, true);
    };
  }, [open, close]);

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    if (e.key === "Tab") return close();
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const nodes = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([disabled])'
      ) ?? []
    );
    const index = nodes.findIndex((n) => n === document.activeElement);
    nodes[
      (index + (e.key === "ArrowDown" ? 1 : -1) + nodes.length) % nodes.length
    ]?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {position &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            onKeyDown={onMenuKeyDown}
            style={{
              top: position.top,
              bottom: position.bottom,
              left: position.left,
              width,
            }}
            className={cn(
              "fixed z-[100] rounded-xl border p-1.5 shadow-lg",
              theme === "dark" ? "border-white/10 bg-[#1b1d23] text-white" : "border-line bg-white"
            )}
          >
            {items.map((item) => (
              <Fragment key={item.id}>
              {item.divider && (
                <div role="separator" className={cn("my-1 h-px", theme === "dark" ? "bg-white/10" : "bg-line")} />
              )}
              {item.section && (
                <p role="presentation" className={cn("px-3 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider", theme === "dark" ? "text-white/50" : "text-ink-subtle")}>
                  {item.section}
                </p>
              )}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors disabled:opacity-40",
                  theme === "dark"
                    ? item.tone === "danger"
                      ? "text-red-400 hover:bg-white/5 focus:bg-white/5"
                      : "text-white hover:bg-white/5 focus:bg-white/5"
                    : item.tone === "danger"
                      ? "text-danger hover:bg-danger-soft focus:bg-surface-page"
                      : "text-ink hover:bg-surface-page focus:bg-surface-page"
                )}
              >
                {item.icon}
                {item.label}
              </button>
              </Fragment>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
