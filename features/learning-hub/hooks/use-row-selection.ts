"use client";

import { useCallback, useMemo, useState } from "react";

export function useRowSelection(visibleIds: readonly string[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);
  const allSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someSelected =
    !allSelected && visibleIds.some((id) => selected.has(id));
  const toggleAll = useCallback(() => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (visibleIds.every((id) => prev.has(id)))
        visibleIds.forEach((id) => n.delete(id));
      else visibleIds.forEach((id) => n.add(id));
      return n;
    });
  }, [visibleIds]);
  return useMemo(
    () => ({
      selected,
      isSelected: (id: string) => selected.has(id),
      toggle,
      toggleAll,
      allSelected,
      someSelected,
    }),
    [selected, toggle, toggleAll, allSelected, someSelected]
  );
}
