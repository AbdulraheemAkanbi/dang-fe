export function serializeFilters<T extends object>(
  filters: T,
  defaults: T
): string {
  const params = new URLSearchParams();
  (Object.keys(filters) as (keyof T & string)[]).forEach((key) => {
    if (filters[key] !== defaults[key]) params.set(key, String(filters[key]));
  });
  return params.toString();
}
