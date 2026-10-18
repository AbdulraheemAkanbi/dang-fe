import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/cn";

export type ViewMode = "list" | "grid";

interface ViewToggleProps {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}

const OPTIONS = [
  { value: "list", label: "List view", Icon: List },
  { value: "grid", label: "Grid view", Icon: LayoutGrid },
] as const;

export function ViewToggle({ value, onChange }: ViewToggleProps) {
  return (
    <div
      role="group"
      aria-label="View mode"
      className="flex gap-1 rounded-lg border border-line bg-white p-1"
    >
      {OPTIONS.map(({ value: option, label, Icon }) => (
        <button
          key={option}
          type="button"
          aria-label={label}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={cn(
            "flex size-8 items-center justify-center rounded-md transition-colors",
            value === option
              ? "bg-ink text-white"
              : "text-ink-muted hover:bg-black/5"
          )}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}
