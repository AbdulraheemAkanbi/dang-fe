"use client";

import { Pencil, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ACCESS_SHORT } from "../data/mock";
import { useContentItem, useContentStats } from "../hooks/use-content";
import type { ContentItem } from "../types";
import { ContentStatusBadge, formatWhen, Kicker, TypeTile } from "./shared";

function Stat({ label, value, note, noteClass = "text-ink-subtle" }: { label: string; value: string; note: string; noteClass?: string }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="text-[13px] text-ink-muted">{label}</p>
      <p className="mt-1 font-heading text-[28px] font-medium">{value}</p>
      <p className={`mt-1 text-xs ${noteClass}`}>{note}</p>
    </div>
  );
}

export function PerformanceDrawer({
  id,
  onClose,
  onUnpublish,
}: {
  id: string | null;
  onClose: () => void;
  onUnpublish: (item: ContentItem) => void;
}) {
  const { data: item } = useContentItem(id);
  const { data: stats } = useContentStats();
  const avg = stats?.avgCompletion ?? 0;
  const watchWord = item?.type === "read" ? "read" : item?.type === "audio" ? "listened to" : "watched";

  return (
    <Dialog open={id !== null} onClose={onClose} label="Performance" placement="right" className="w-full max-w-[640px]">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 className="font-heading text-xl font-medium">Performance</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          {!item ? (
            <Skeleton className="h-96" />
          ) : (
            <>
              <div className="flex items-start gap-4">
                <TypeTile item={item} className="h-[84px] w-[118px] [&>svg]:size-7" />
                <div className="min-w-0">
                  <Kicker item={item} />
                  <h3 className="mt-1 text-lg font-medium leading-snug">{item.title}</h3>
                  <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <ContentStatusBadge status={item.status} />
                    {item.publishAt && formatWhen(item.publishAt)}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <Stat label="Views" value={item.views.toLocaleString("en-NG")} note={`+${item.viewsLast24h.toLocaleString("en-NG")} in 24 hrs`} noteClass="text-success" />
                <Stat
                  label="Completion"
                  value={`${item.completion}%`}
                  note={item.completion >= avg ? `Above your ${avg}% average` : `Below your ${avg}% average`}
                  noteClass={item.completion >= avg ? "text-success" : "text-[#b5652b]"}
                />
                <Stat
                  label="Saved"
                  value={item.saved.toLocaleString("en-NG")}
                  note={`${item.views ? ((item.saved / item.views) * 100).toFixed(1) : "0"}% of viewers`}
                />
                <Stat label="Replies" value={item.replies.toLocaleString("en-NG")} note="In the Dang Hub thread" />
              </div>

              <section className="mt-6 rounded-xl border border-line">
                <h3 className="border-b border-line px-5 py-4 text-[15px] font-medium">Who {watchWord} it</h3>
                <ul className="space-y-4 p-5">
                  {item.tierViews.map((t) => (
                    <li key={t.tier}>
                      <div className="flex justify-between text-sm">
                        <span className="text-ink-muted">{ACCESS_SHORT[t.tier]}</span>
                        <span className="font-medium text-ink">
                          {t.viewed.toLocaleString("en-NG")} of {t.total.toLocaleString("en-NG")}
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`${ACCESS_SHORT[t.tier]} reach`}
                        aria-valuemin={0}
                        aria-valuemax={t.total}
                        aria-valuenow={t.viewed}
                        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-page"
                      >
                        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(t.viewed / t.total) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                  {item.tierViews.length === 0 && <li className="text-sm text-ink-subtle">No views yet.</li>}
                </ul>
              </section>
            </>
          )}
        </div>
        {item && (
          <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-5">
            {item.status === "published" ? (
              <Button variant="outline" size="lg" onClick={() => onUnpublish(item)}>
                Unpublish
              </Button>
            ) : (
              <span />
            )}
            <Link
              href={`/content/${item.id}/edit`}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white hover:bg-brand-700"
            >
              <Pencil className="size-4" aria-hidden /> Edit content
            </Link>
          </div>
        )}
      </div>
    </Dialog>
  );
}
