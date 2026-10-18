"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { DataTableColumn } from "@/components/ui/data-table";
import { DateFilter } from "@/components/ui/date-filter";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/format";
import { useFeedback } from "../hooks/use-lifestyle";
import type { Feedback, FeedbackFilters, ProductInterest, WouldBuy } from "../types";
import { formatLongDay } from "./format";
import { ListCard, useListFilters } from "./list-card";
import { DetailDrawer, INTERESTS, PersonCell, Stars, StatusBadge, WOULD_BUY } from "./shared";

const INTEREST_OPTIONS = INTERESTS.map((i) => ({ value: i, label: i }));
const BUY_OPTIONS = (Object.keys(WOULD_BUY) as WouldBuy[]).map((s) => ({ value: s, label: `Would buy: ${WOULD_BUY[s].label}` }));

export function FeedbackScreen() {
  const list = useListFilters<FeedbackFilters>({ interest: "", date: "", wouldBuy: "" });
  const query = useFeedback(list.filters);
  const [open, setOpen] = useState<Feedback | null>(null);

  const columns: DataTableColumn<Feedback>[] = [
    { id: "member", header: "Member", cell: (f) => <PersonCell name={f.name} username={f.username} avatarUrl={f.avatarUrl} /> },
    { id: "product", header: "Product Tested", cell: (f) => <span className="text-[15px] text-ink">{f.product}</span> },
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
              aria-label="Filter by product interest"
              placeholder="Product interest"
              options={INTEREST_OPTIONS}
              value={list.filters.interest}
              onChange={(e) => list.patch({ interest: e.target.value as ProductInterest | "" })}
            />
            <DateFilter label="Submitted Date" value={list.filters.date} onChange={(date) => list.patch({ date })} />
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

      <DetailDrawer
        open={Boolean(open)}
        title="Product Feedback"
        onClose={() => setOpen(null)}
        footer={
          <Button variant="outline" onClick={() => setOpen(null)} className="min-w-[116px]">
            Cancel
          </Button>
        }
      >
        {open && (
          <section className="rounded-xl border border-line p-5 sm:p-6">
            <div className="flex items-center gap-3 border-b border-line pb-4">
              <Avatar name={open.name} src={open.avatarUrl} className="size-12" />
              <div className="min-w-0">
                <h3 className="text-lg font-medium text-ink">{open.name}</h3>
                <p className="text-sm text-ink-muted">
                  {open.product} ({open.productCategory}) · Submitted {formatLongDay(open.submittedAt)}
                </p>
              </div>
            </div>
            <dl className="mt-4 space-y-4">
              <div>
                <dt className="text-xs text-ink-muted">Rating</dt>
                <dd className="mt-1.5">
                  <Stars rating={open.rating} size="lg" />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Would you buy it?</dt>
                <dd className="mt-1.5">
                  <StatusBadge {...WOULD_BUY[open.wouldBuy]} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Written feedback</dt>
                <dd className="mt-1.5 rounded-lg bg-surface-page p-4 text-sm leading-6 text-ink">{open.comment}</dd>
              </div>
            </dl>
          </section>
        )}
      </DetailDrawer>
    </>
  );
}
