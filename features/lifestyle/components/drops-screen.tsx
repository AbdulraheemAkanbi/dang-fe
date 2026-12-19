"use client";

import { Check, Copy, Eye } from "lucide-react";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { DataTableColumn } from "@/components/ui/data-table";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, formatShortDate } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useDeleteDrop, useDrop, useDropCategories, useDrops, useSetDropPublished } from "../hooks/use-lifestyle";
import type { Drop, DropFilters, DropStatus } from "../types";
import { formatDateTime } from "./format";
import { ListCard, useListFilters } from "./list-card";
import { errorMessage } from "@/services/core/api-error";
import { DetailDrawer, DetailRow, DROP_STATUS, InterestTags, ProductThumb, StatusBadge, TIER_LABEL } from "./shared";

const STATUS_OPTIONS = (Object.keys(DROP_STATUS) as DropStatus[]).map((s) => ({ value: s, label: DROP_STATUS[s].label }));

export function DropsScreen() {
  const list = useListFilters<DropFilters>({ status: "", category: "" });
  const query = useDrops(list.filters);
  const categories = useDropCategories();
  const categoryOptions = (categories.data ?? []).map((c) => ({ value: c.value, label: `${c.value} (${c.count})` }));
  const [open, setOpen] = useState<Drop | null>(null);

  const columns: DataTableColumn<Drop>[] = [
    {
      id: "product",
      header: "Product",
      cell: (d) => (
        <span className="flex items-center gap-3">
          <ProductThumb title={d.title} imageUrl={d.imageUrl} />
          <span className="text-[15px] font-medium text-ink">{d.title}</span>
        </span>
      ),
    },
    { id: "category", header: "Category", cell: (d) => <span className="text-ink">{d.category || "—"}</span> },
    { id: "published", header: "Published", cell: (d) => <span className="text-ink">{formatShortDate(d.publishedAt)}</span> },
    { id: "expires", header: "Expires", cell: (d) => <span className="text-ink">{formatShortDate(d.expiresAt)}</span> },
    { id: "status", header: "Status", cell: (d) => <StatusBadge {...DROP_STATUS[d.status]} /> },
    {
      id: "view",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-14",
      cell: (d) => (
        <button
          type="button"
          aria-label={`View ${d.title}`}
          onClick={() => setOpen(d)}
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
        searchLabel="Search drops"
        search={list.search}
        onSearch={list.setSearch}
        filters={
          <>
            {categoryOptions.length > 0 && (
              <Select
                variant="filter"
                aria-label="Filter by category"
                placeholder="Category"
                options={categoryOptions}
                value={list.filters.category}
                onChange={(e) => list.patch({ category: e.target.value })}
              />
            )}
            <Select
              variant="filter"
              aria-label="Filter by status"
              placeholder="Status"
              options={STATUS_OPTIONS}
              value={list.filters.status}
              onChange={(e) => list.patch({ status: e.target.value as DropFilters["status"] })}
            />
          </>
        }
        columns={columns}
        data={query.data}
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        emptyState="No drops match your filters."
        getRowId={(d) => d.id}
        pageSize={list.filters.pageSize}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
      />
      <DropDetailsDrawer preview={open} onClose={() => setOpen(null)} />
    </>
  );
}

function DropDetailsDrawer({ preview, onClose }: { preview: Drop | null; onClose: () => void }) {
  const push = useToastStore((s) => s.push);
  const id = preview?.id ?? null;
  const { data: drop, isLoading } = useDrop(id, preview ?? undefined);
  const remove = useDeleteDrop();
  const toggle = useSetDropPublished();
  const isDraft = drop?.status === "draft";

  const setPublished = (d: Drop, publish: boolean) =>
    toggle.mutate(
      { id: d.id, publish },
      {
        onSuccess: () => push({ tone: "success", title: publish ? "Drop published" : "Drop moved back to drafts" }),
        onError: (e) => push({ tone: "error", title: publish ? "Couldn't publish the drop" : "Couldn't unpublish the drop", description: errorMessage(e) }),
      }
    );
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      push({ tone: "error", title: "Couldn't copy the link" });
    }
  };

  return (
    <>
      <DetailDrawer
        open={Boolean(id)}
        title="Drop Details"
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" onClick={onClose} className="min-w-[116px]">
              Cancel
            </Button>
            <Button variant="outline-danger" className="ml-auto" disabled={!drop} onClick={() => setConfirming(true)}>
              Delete drop
            </Button>
            {drop && (
              <Button variant="outline" loading={toggle.isPending} onClick={() => setPublished(drop, isDraft)}>
                {isDraft ? "Publish" : "Unpublish"}
              </Button>
            )}
            {drop ? (
              <LinkButton href={`/commerce/lifestyle/drops/${drop.id}/edit`} variant="outline">
                Edit drop
              </LinkButton>
            ) : (
              <Button variant="outline" disabled>
                Edit drop
              </Button>
            )}
          </>
        }
      >
        {isLoading || !drop ? (
          <Skeleton className="h-[420px] rounded-xl" />
        ) : (
          <section className="rounded-xl border border-line p-5">
            <div className="flex flex-col gap-4 sm:flex-row">
              <ProductThumb title={drop.title} imageUrl={drop.imageUrl} className="size-[150px] rounded-lg" />
              <div className="min-w-0">
                <h3 className="text-lg font-medium text-ink">{drop.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{drop.description}</p>
                {drop.price !== null && (
                  <p className="mt-2 font-semibold text-ink">
                    {formatMoney(drop.price, drop.currency)}
                    {drop.compareAtPrice !== null && (
                      <s className="ml-2 text-sm font-normal text-ink-muted">{formatMoney(drop.compareAtPrice, drop.currency)}</s>
                    )}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 border-y border-line py-2">
              <DetailRow label="Status">
                <StatusBadge {...DROP_STATUS[drop.status]} />
              </DetailRow>
              {drop.category && <DetailRow label="Category">{drop.category}</DetailRow>}
              <DetailRow label="Early access for">{TIER_LABEL[drop.minTier]}</DetailRow>
              <DetailRow label={drop.status === "draft" || drop.status === "upcoming" ? "Publishes" : "Published"}>{formatDateTime(drop.publishedAt)}</DetailRow>
              <DetailRow label="Early-access duration">{drop.earlyAccessHours} hours</DetailRow>
              <DetailRow label="Early access ends">{formatDateTime(drop.expiresAt)}</DetailRow>
            </div>
            {drop.contents.length > 0 && (
              <div className="mt-4">
                <p className="mb-1.5 text-xs text-ink-muted">What&apos;s inside</p>
                <InterestTags interests={drop.contents} />
              </div>
            )}
            <label htmlFor="drop-url" className="mt-4 block text-xs text-ink-muted">
              External shop URL
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="drop-url"
                readOnly
                value={drop.shopUrl}
                onFocus={(e) => e.target.select()}
                className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface-page px-3 text-sm text-ink-muted"
              />
              <Button variant="outline" className="h-11" onClick={() => copy(drop.shopUrl)}>
                {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </section>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={confirming}
        title="Delete this drop?"
        description="Members will no longer see this drop, and an announcement that hasn't gone out is withdrawn. This can't be undone."
        confirmLabel="Delete drop"
        loading={remove.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          drop &&
          remove.mutate(drop.id, {
            onSuccess: () => {
              setConfirming(false);
              onClose();
              push({ tone: "success", title: "Drop deleted" });
            },
            onError: (e) => push({ tone: "error", title: "Couldn't delete the drop", description: errorMessage(e) }),
          })
        }
      />
    </>
  );
}
