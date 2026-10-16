"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

export function ExpandableText({
  text,
  collapsedParagraphs = 2,
  className,
}: {
  text: string;
  collapsedParagraphs?: number;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
  const visible = expanded
    ? paragraphs
    : paragraphs.slice(0, collapsedParagraphs);
  return (
    <div className={className}>
      <div className="space-y-4 text-[15px] leading-7 text-ink-muted">
        {visible.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {paragraphs.length > collapsedParagraphs && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
          className="mt-2 inline-flex items-center gap-1 text-[15px] text-brand-500 hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 transition-transform",
              expanded && "rotate-180"
            )}
          />
        </button>
      )}
    </div>
  );
}
