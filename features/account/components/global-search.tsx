"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useAdminSearch } from "../hooks/use-account";
import type { SearchHit } from "../types";

/**
 * Topbar "Search in DANG" (`/admin/search`). Ctrl+/ (or ⌘/) focuses it. Results come in groups the
 * signed-in role can open, up to 5 each; arrows move, Enter opens. An exact code (MEM-, MOD-, TKT-,
 * SIG-) goes straight to the record.
 */
export function GlobalSearch() {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebouncedValue(q, 250);
  const { data, isFetching, isError, error } = useAdminSearch(debounced);
  const hits: SearchHit[] = data?.groups.flatMap((g) => g.items) ?? [];
  const ready = debounced.trim().length >= 2;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    inputRef.current?.blur();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(hits.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      const target = data?.jumpTo ?? hits[active]?.href;
      if (target && ready) go(target);
    }
  };

  let n = -1;
  return (
    <div className="relative w-full max-w-[350px]" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <SearchInput
        ref={inputRef}
        aria-label="Search in DANG"
        placeholder="Search in DANG"
        role="combobox"
        aria-expanded={open && ready}
        aria-controls={listId}
        aria-autocomplete="list"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        trailing={<kbd className="rounded bg-gray-100 px-2 py-1 font-sans text-[11px] text-ink-muted">CTRL + /</kbd>}
      />
      {open && ready && (
        <div id={listId} role="listbox" className="absolute left-0 top-12 z-30 max-h-[70vh] w-[min(480px,90vw)] overflow-y-auto rounded-lg border border-line bg-white py-2 shadow-lg">
          {data?.jumpTo && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(data.jumpTo!)} className="block w-full px-4 py-2 text-left text-sm font-medium text-brand-500 hover:bg-surface-page">
              Open {debounced.trim().toUpperCase()} →
            </button>
          )}
          {isFetching && !data && (
            <div className="space-y-2 px-4 py-2">
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
            </div>
          )}
          {isError && <p className="px-4 py-3 text-sm text-danger">{errorMessage(error)}</p>}
          {data && !data.jumpTo && data.groups.length === 0 && <p className="px-4 py-3 text-sm text-ink-muted">Nothing matches “{debounced.trim()}”.</p>}
          {data?.groups.map((g) => (
            <div key={g.key} role="group" aria-label={g.label} className="py-1">
              <p className="px-4 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">{g.label}</p>
              {g.items.map((it) => {
                n += 1;
                const idx = n;
                return (
                  <button
                    key={it.id}
                    type="button"
                    role="option"
                    aria-selected={idx === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => go(it.href)}
                    className={cn("block w-full px-4 py-2 text-left", idx === active ? "bg-surface-page" : "hover:bg-surface-page")}
                  >
                    <span className="block truncate text-sm text-ink">{it.title}</span>
                    {it.detail && <span className="block truncate text-xs text-ink-subtle">{it.detail}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
