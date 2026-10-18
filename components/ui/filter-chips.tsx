import { cn } from "@/lib/cn";

export interface FilterChipOption<T extends string> {
  value: T;
  label: string;
  /** Shown as "All (20)". */
  count?: number | undefined;
}

interface FilterChipsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly FilterChipOption<T>[];
  ariaLabel: string;
}

/** Single-select pill filters such as "All (20) · Active (4) · Inactive (7)". */
export function FilterChips<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: FilterChipsProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-2"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-8 rounded-md border px-3 text-xs transition-colors",
              active
                ? "border-brand-100 bg-brand-50 font-medium text-brand-500"
                : "border-line bg-white text-ink hover:bg-surface-page"
            )}
          >
            {option.label}
            {option.count !== undefined && ` (${option.count})`}
          </button>
        );
      })}
    </div>
  );
}
