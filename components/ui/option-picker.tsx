"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  /** Second line, e.g. "All 2,102 members". */
  description?: string;
  /** Right-aligned count, e.g. type filter totals. */
  count?: number;
  icon?: ReactNode;
  /** Draw a separator above this option. */
  divider?: boolean;
  /** Small uppercase group label above this option, e.g. "Nigeria". */
  heading?: string;
}

interface OptionPickerProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly PickerOption<T>[];
  label: string;
  /** Trigger content; defaults to the selected label. */
  trigger?: ReactNode;
  leadingIcon?: ReactNode;
  className?: string;
  menuClassName?: string;
  align?: "start" | "end";
  /** Adds a search box at the top of the menu (filters by label/description). */
  searchPlaceholder?: string;
}

/**
 * Single-select listbox with descriptions, counts and a check on the selected row.
 * Used where a native <select> can't show the extra detail (time zone, access, type filters).
 */
export function OptionPicker<T extends string>({
  value,
  onChange,
  options,
  label,
  trigger,
  leadingIcon,
  className,
  menuClassName,
  align = "start",
  searchPlaceholder,
}: OptionPickerProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const id = useId();
  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => `${o.label} ${o.description ?? ""}`.toLowerCase().includes(q)) : options;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    (searchRef.current ?? listRef.current)?.focus();
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const openMenu = () => {
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (v: T) => {
    onChange(v);
    setOpen(false);
  };

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") setActive((i) => Math.min(shown.length - 1, i + 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(0, i - 1));
    else if (e.key === "Home" && !searchPlaceholder) setActive(0);
    else if (e.key === "End" && !searchPlaceholder) setActive(shown.length - 1);
    else if (e.key === "Enter" || (e.key === " " && !searchPlaceholder)) {
      const o = shown[active];
      if (o) choose(o.value);
    } else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${selected?.label ?? ""}`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            openMenu();
          }
        }}
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-lg border border-line bg-white px-3.5 text-left text-sm text-ink hover:bg-surface-page",
          className
        )}
      >
        {leadingIcon}
        <span className="min-w-0 flex-1 truncate">{trigger ?? selected?.label}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-ink-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && searchPlaceholder && (
        <div
          className={cn(
            "absolute z-30 mt-1.5 min-w-full rounded-t-xl border border-b-0 border-line bg-white p-1.5 pb-0",
            align === "end" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onListKey}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            aria-controls={`${id}-list`}
            aria-activedescendant={`${id}-opt-${active}`}
            className="h-9 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand-500"
          />
        </div>
      )}
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onListKey}
          className={cn(
            "absolute z-30 mt-1.5 min-w-full overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-lg focus:outline-none",
            searchPlaceholder && "mt-[calc(0.375rem+2.625rem)] rounded-t-none border-t-0",
            align === "end" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          {shown.length === 0 && <li className="px-3 py-2.5 text-sm text-ink-subtle">No matches</li>}
          {shown.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li key={o.value} role="presentation">
                {o.divider && <div className="my-1.5 h-px bg-line" />}
                {o.heading && !q && <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">{o.heading}</p>}
                <div
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(o.value)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5",
                    isSelected ? "bg-brand-50" : i === active ? "bg-surface-page" : ""
                  )}
                >
                  {o.icon}
                  <span className="min-w-0 flex-1">
                    <span className={cn("block whitespace-nowrap text-sm text-ink", isSelected && "font-medium")}>{o.label}</span>
                    {o.description && <span className="block whitespace-nowrap text-xs text-ink-subtle">{o.description}</span>}
                  </span>
                  {o.count !== undefined && <span className="text-xs text-ink-subtle">{o.count}</span>}
                  {isSelected && <Check className="size-4 shrink-0 text-brand-500" aria-hidden />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
