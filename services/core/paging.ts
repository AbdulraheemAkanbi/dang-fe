/** Stop after this many pages so a runaway list can't hang a screen. */
export const MAX_PAGES = 20;

/**
 * Reads every page of a `page`/`pageSize` list for screens that show the whole list at once
 * (pickers, tabs without a pager). `fetchPage` returns one page with the API's `totalPages`.
 */
export async function readAllPages<P extends { items: unknown[]; totalPages: number }>(
  fetchPage: (page: number) => Promise<P>,
  maxPages = MAX_PAGES
): Promise<{ first: P; items: P["items"] }> {
  const first = await fetchPage(1);
  const items: P["items"] = [...first.items];
  const last = Math.min(first.totalPages, maxPages);
  for (let page = 2; page <= last; page++) {
    const next = await fetchPage(page);
    items.push(...next.items);
    if (next.items.length === 0) break;
  }
  return { first, items };
}
