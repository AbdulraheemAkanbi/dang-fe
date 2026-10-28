"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { z } from "zod";

/**
 * Filters that live in the query string, so they survive opening a row and coming back.
 * Values equal to the schema default are left out of the URL.
 */
export function useUrlState<TSchema extends z.ZodType<Record<string, unknown>>>(
  schema: TSchema
) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const defaults = useMemo(() => schema.parse({}) as z.infer<TSchema>, [schema]);
  const value = useMemo(
    () => schema.parse(Object.fromEntries(params.entries())) as z.infer<TSchema>,
    [schema, params]
  );

  const set = useCallback(
    (patch: Partial<z.infer<TSchema>>) => {
      // Any filter change goes back to page 1 unless the patch sets the page itself.
      const next = {
        ...value,
        ...("page" in value && !("page" in patch) ? { page: 1 } : {}),
        ...patch,
      } as Record<string, unknown>;
      const qs = new URLSearchParams();
      for (const [key, v] of Object.entries(next)) {
        if (v === undefined || v === "" || v === (defaults as Record<string, unknown>)[key]) continue;
        qs.set(key, String(v));
      }
      const query = qs.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [value, defaults, pathname, router]
  );

  const reset = useCallback(
    (keep: Partial<z.infer<TSchema>> = {}) => {
      const qs = new URLSearchParams();
      for (const [key, v] of Object.entries(keep))
        if (v !== undefined && v !== "") qs.set(key, String(v));
      const query = qs.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router]
  );

  return [value, set, reset] as const;
}
