"use client";

import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { LinkButton } from "@/components/ui/button";
import { FOUNDER } from "../data/mock";

/** Content header and New content. Replies live on each piece’s page (/content/[id]). */
export function ContentShell({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[30px] font-medium">Content</h1>
          <p className="mt-1 text-sm text-ink-muted">Create and schedule what members see from {FOUNDER}.</p>
        </div>
        <LinkButton href="/content/new" variant="dark" size="lg" leftIcon={<Plus className="size-4" aria-hidden />}>
          New content
        </LinkButton>
      </div>
      {children}
    </div>
  );
}
