"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { ZodType, ZodTypeDef } from "zod";
import { serializeFilters } from "@/lib/url-filters";

export function useUrlFilters<T extends { page: number }>(
  schema: ZodType<T, ZodTypeDef, unknown>
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const defaults = useMemo(() => schema.parse({}), [schema]);
  const filters = useMemo(
    () => schema.parse(Object.fromEntries(new URLSearchParams(searchParams))),
    [schema, searchParams]
  );

  const update = useCallback(
    (patch: Partial<T>) => {
      const resetPage = "page" in patch ? {} : { page: 1 };
      const query = serializeFilters(
        { ...filters, ...resetPage, ...patch },
        defaults
      );
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [filters, defaults, pathname, router]
  );

  return { filters, update };
}
