"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { DataTableColumn } from "@/components/ui/data-table";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { errorMessage } from "@/services/core/api-error";
import { useFeedback, useFeedbackItem, useSetFeatured } from "../hooks/use-lifestyle";
import type { Feedback, FeedbackFilters, WouldBuy } from "../types";
import { formatLongDay } from "./format";
import { ListCard, useListFilters } from "./list-card";
import { DetailDrawer, PersonCell, Stars, StatusBadge, WOULD_BUY } from "./shared";

const RATING_OPTIONS = [5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: `${r} star${r === 1 ? "" : "s"}` }));
const BUY_OPTIONS = (Object.keys(WOULD_BUY) as WouldBuy[]).map((s) => ({ value: s, label: `Would buy: ${WOULD_BUY[s].label}` }));

export function FeedbackScreen() {
  const list = useListFilters<FeedbackFilters>({ rating: "", wouldBuy: "" });
  const query = useFeedback(list.filters);
  const [open, setOpen] = useState<Feedback | null>(null);

  const columns: DataTableColumn<Feedback>[] = [
    { id: "member", header: "Member", cell: (f) => <PersonCell name={f.name} username={f.username} avatarUrl={f.avatarUrl} /> },
    {
      id: "product",
      header: "Product Tested",
      cell: (f) => (
        <span className="text-[15px] text-ink">
          {f.product}
          {f.featured && <span className="ml-2 text-xs text-brand-500">Featured</span>}
        </span>
      ),
    },
    { id: "rating", header: "Rating", cell: (f) => <Stars rating={f.rating} /> },
    { id: "status", header: "Status", cell: (f) => <StatusBadge {...WOULD_BUY[f.wouldBuy]} /> },
    { id: "submitted", header: "Submitted", cell: (f) => <span className="text-[15px] text-ink">{formatShortDate(f.submittedAt)}</span> },
    {
      id: "view",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-14",
      cell: (f) => (
        <button
          type="button"
          aria-label={`View feedback from ${f.name}`}
          onClick={() => setOpen(f)}
          className="flex size-8 items-center justify-center rounded-md text-ink-subtle hover:bg-black/5 hover:text-ink"
        >
          <Eye className="size-5" />
        </button>
      ),
    },
  ];

  return (
    <>
      <ListCard
        searchLabel="Search by name or username"
        search={list.search}
        onSearch={list.setSearch}
        filters={
          <>
            <Select
              variant="filter"
              aria-label="Filter by rating"
              placeholder="Rating"
              options={RATING_OPTIONS}
              value={list.filters.rating}
              onChange={(e) => list.patch({ rating: e.target.value })}
            />
            <Select
              variant="filter"
              aria-label="Filter by would-buy answer"
              placeholder="Status"
              options={BUY_OPTIONS}
              value={list.filters.wouldBuy}
              onChange={(e) => list.patch({ wouldBuy: e.target.value as WouldBuy | "" })}
            />
          </>
        }
        columns={columns}
        data={query.data}
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        emptyState="No feedback matches your filters."
        getRowId={(f) => f.id}
        pageSize={list.filters.pageSize}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
      />

      <FeedbackDrawer preview={open} onClose={() => setOpen(null)} />
    </>
  );
}

function FeedbackDrawer({ preview, onClose }: { preview: Feedback | null; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const { data } = useFeedbackItem(preview?.id ?? null, preview ?? undefined);
  const feature = useSetFeatured();
  const item = preview ? (data ?? preview) : null;

  const toggleFeatured = (f: Feedback) =>
    feature.mutate(
      { id: f.id, featured: !f.featured },
      {
        onSuccess: () => push({ tone: "success", title: f.featured ? "Quote removed from the drop" : "Shown on the drop as a quote" }),
        onError: (e) => push({ tone: "error", title: "Couldn't update the feedback", description: errorMessage(e) }),
      }
    );

  return (
    <DetailDrawer
      open={Boolean(item)}
      title="Product Feedback"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} className="min-w-[116px]">
            Cancel
          </Button>
          {item && (
            <Button variant={item.featured ? "outline" : "primary"} className="ml-auto" loading={feature.isPending} onClick={() => toggleFeatured(item)}>
              {item.featured ? "Hide from the drop" : "Show on the drop"}
            </Button>
          )}
        </>
      }
    >
      {item && (
        <section className="rounded-xl border border-line p-5 sm:p-6">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <Avatar name={item.name} src={item.avatarUrl} className="size-12" />
            <div className="min-w-0">
              <h3 className="text-lg font-medium text-ink">{item.name}</h3>
              <p className="text-sm text-ink-muted">
                {item.product}
                {item.productCategory && ` (${item.productCategory})`} · Submitted {formatLongDay(item.submittedAt)}
              </p>
            </div>
          </div>
          <dl className="mt-4 space-y-4">
            <div>
              <dt className="text-xs text-ink-muted">Rating</dt>
              <dd className="mt-1.5">
                <Stars rating={item.rating} size="lg" />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Would you buy it?</dt>
              <dd className="mt-1.5">
                <StatusBadge {...WOULD_BUY[item.wouldBuy]} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Written feedback</dt>
              <dd className="mt-1.5 rounded-lg bg-surface-page p-4 text-sm leading-6 text-ink">{item.comment}</dd>
            </div>
            {item.featured && (
              <p className="text-xs text-brand-500">Shown on the drop as a tester quote.</p>
            )}
          </dl>
        </section>
      )}
    </DetailDrawer>
  );
}
