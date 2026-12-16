import { ArrowUpRight, CreditCard, Flag, HeartPulse, ReceiptText, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { AttentionItem } from "../types";

const STYLE: Record<AttentionItem["id"], { icon: LucideIcon; tile: string; link: string }> = {
  "anonymous-posts": { icon: ShieldCheck, tile: "bg-blue-50 text-blue-600", link: "text-blue-600" },
  "reported-content": { icon: Flag, tile: "bg-danger-soft text-danger", link: "text-danger" },
  "expiring-subscriptions": { icon: CreditCard, tile: "bg-orange-50 text-orange-500", link: "text-orange-500" },
  "crisis-signals": { icon: HeartPulse, tile: "bg-pink-50 text-pink-600", link: "text-pink-600" },
  "failed-payments": { icon: ReceiptText, tile: "bg-amber-50 text-amber-600", link: "text-amber-600" },
};

/** The design's three cards always show; crisis signals and failed payments only when there are some. */
const ALWAYS = new Set<AttentionItem["id"]>(["anonymous-posts", "reported-content", "expiring-subscriptions"]);

export function NeedsAttention({ items }: { items: AttentionItem[] | undefined }) {
  return (
    <Card>
      <CardHeader title="Needs Attention" className="border-b border-line" />
      <div className="grid gap-4 p-4 sm:grid-cols-3">
        {!items
          ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[94px] rounded-lg" />)
          : items.filter((i) => ALWAYS.has(i.id) || i.count > 0).map((item) => {
              const style = STYLE[item.id];
              const Icon = style.icon;
              return (
                <div key={item.id} className="rounded-lg border border-line p-3.5">
                  <div className="flex items-center gap-3">
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", style.tile)}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <p className="leading-tight">
                      <span className="block text-base font-semibold">{item.count}</span>
                      <span className="text-[13px] text-ink">{item.label}</span>
                    </p>
                  </div>
                  <p className="mt-3 flex items-center gap-1 text-xs text-ink-subtle">
                    {item.caption}
                    <Link
                      href={item.href}
                      className={cn("ml-1 inline-flex items-center gap-0.5 font-medium hover:underline", style.link)}
                    >
                      Review <ArrowUpRight className="size-3" aria-hidden />
                      <span className="sr-only">{item.label}</span>
                    </Link>
                  </p>
                </div>
              );
            })}
      </div>
    </Card>
  );
}
