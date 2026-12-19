"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { DataTableColumn } from "@/components/ui/data-table";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { errorMessage } from "@/services/core/api-error";
import { useDecideTester, useTester, useTesters } from "../hooks/use-lifestyle";
import type { Facet, Tester, TesterFilters, TesterStatus } from "../types";
import { formatLongDay } from "./format";
import { ListCard, useListFilters } from "./list-card";
import { DetailDrawer, InterestTags, PersonCell, Stars, StatusBadge, TESTER_STATUS, WOULD_BUY } from "./shared";

const facetOptions = (f: Facet[] | undefined) => (f ?? []).map((x) => ({ value: x.value, label: x.count ? `${x.value} (${x.count})` : x.value }));
const STATUS_OPTIONS = (Object.keys(TESTER_STATUS) as TesterStatus[]).map((s) => ({ value: s, label: TESTER_STATUS[s].label }));

export function TestersScreen() {
  const list = useListFilters<TesterFilters>({ interest: "", skinType: "", status: "" });
  const query = useTesters(list.filters);
  const interestOptions = facetOptions(query.data?.interests);
  const skinOptions = facetOptions(query.data?.skinTypes);
  // Keep the row snapshot so the drawer can show the result of accept/reject straight away.
  const [open, setOpen] = useState<Tester | null>(null);

  const columns: DataTableColumn<Tester>[] = [
    { id: "member", header: "Member", cell: (t) => <PersonCell name={t.name} username={t.username} avatarUrl={t.avatarUrl} /> },
    { id: "interests", header: "Product Interests", cell: (t) => <InterestTags interests={t.interests} /> },
    { id: "drop", header: "Drop", cell: (t) => <span className="text-[15px] text-ink">{t.dropTitle || "—"}</span> },
    { id: "skin", header: "Skin Type", cell: (t) => <span className="text-[15px] text-ink">{t.skinType || "—"}</span> },
    { id: "applied", header: "Applied", cell: (t) => <span className="text-[15px] text-ink">{formatShortDate(t.appliedAt)}</span> },
    { id: "status", header: "Status", cell: (t) => <StatusBadge {...TESTER_STATUS[t.status]} /> },
    {
      id: "view",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-14",
      cell: (t) => (
        <button
          type="button"
          aria-label={`View ${t.name}'s application`}
          onClick={() => setOpen(t)}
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
              options={interestOptions}
              value={list.filters.interest}
              onChange={(e) => list.patch({ interest: e.target.value })}
            />
            <Select
              variant="filter"
              aria-label="Filter by skin type"
              placeholder="Skin type"
              options={skinOptions}
              value={list.filters.skinType}
              onChange={(e) => list.patch({ skinType: e.target.value })}
            />
            <Select
              variant="filter"
              aria-label="Filter by status"
              placeholder="Status"
              options={STATUS_OPTIONS}
              value={list.filters.status}
              onChange={(e) => list.patch({ status: e.target.value as TesterStatus | "" })}
            />
          </>
        }
        columns={columns}
        data={query.data}
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        emptyState="No applications match your filters."
        getRowId={(t) => t.id}
        pageSize={list.filters.pageSize}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
      />
      <TesterDrawer tester={open} onClose={() => setOpen(null)} onDecided={setOpen} />
    </>
  );
}

type Decision = "selected" | "rejected";

const CONFIRM: Record<Decision, { title: string; description: string; label: string; tone: "primary" | "danger"; toast: string }> = {
  selected: {
    title: "Accept this tester application",
    description:
      "This member will be selected for the product testing programme and told in the app.",
    label: "Accept application",
    tone: "primary",
    toast: "Application accepted",
  },
  rejected: {
    title: "Reject this tester application?",
    description: "This member will not be selected for the product testing programme",
    label: "Reject application",
    tone: "danger",
    toast: "Application rejected",
  },
};

function TesterDrawer({
  tester: preview,
  onClose,
  onDecided,
}: {
  tester: Tester | null;
  onClose: () => void;
  onDecided: (t: Tester) => void;
}) {
  const push = useToastStore((s) => s.push);
  const { data } = useTester(preview?.id ?? null, preview ?? undefined);
  const tester = preview ? (data ?? preview) : null;
  const decide = useDecideTester();
  const [confirm, setConfirm] = useState<Decision | null>(null);
  const pending = tester?.status === "pending";

  return (
    <>
      <DetailDrawer
        open={Boolean(tester)}
        title="Tester Details"
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" onClick={onClose} className="min-w-[132px]">
              Cancel
            </Button>
            {pending && (
              <>
                <Button variant="outline-danger" className="ml-auto" onClick={() => setConfirm("rejected")}>
                  Reject
                </Button>
                <Button onClick={() => setConfirm("selected")}>Accept</Button>
              </>
            )}
          </>
        }
      >
        {tester && (
          <section className="rounded-xl border border-line p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <Avatar name={tester.name} src={tester.avatarUrl} className="size-14" />
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-medium text-ink">{tester.name}</h3>
                <p className="text-sm text-ink-muted">
                  {tester.username && `@${tester.username} · `}Applied {formatLongDay(tester.appliedAt)}
                </p>
              </div>
              <StatusBadge {...TESTER_STATUS[tester.status]} />
            </div>
            <div className="mt-4 space-y-4 border-b border-line pb-4">
              <div>
                <p className="mb-1.5 text-xs text-ink-muted">Product interests</p>
                <InterestTags interests={tester.interests} />
              </div>
              <div>
                <p className="text-xs text-ink-muted">Skin type</p>
                <p className="mt-1 text-[15px] text-ink">{tester.skinType || "—"}</p>
              </div>
              {tester.dropTitle && (
                <div>
                  <p className="text-xs text-ink-muted">Applied to test</p>
                  <p className="mt-1 text-[15px] text-ink">{tester.dropTitle}</p>
                </div>
              )}
              {tester.motivation && (
                <div>
                  <p className="text-xs text-ink-muted">Why she wants to test it</p>
                  <p className="mt-1 text-sm leading-6 text-ink">{tester.motivation}</p>
                </div>
              )}
            </div>
            <div className="mt-4 rounded-lg bg-surface-page p-4">
              <p className="text-xs text-ink-muted">Delivery address</p>
              <p className="mt-1.5 text-[15px] text-ink">{tester.deliveryAddress || "—"}</p>
            </div>
            {tester.feedback.length > 0 && (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-ink-muted">Her feedback</p>
                {tester.feedback.map((f) => (
                  <div key={f.id} className="rounded-lg border border-line p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-ink">{f.product}</span>
                      <StatusBadge {...WOULD_BUY[f.wouldBuy]} />
                    </div>
                    <div className="mt-1.5">
                      <Stars rating={f.rating} />
                    </div>
                    <p className="mt-2 text-sm leading-6 text-ink">{f.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </DetailDrawer>

      {confirm && tester && (
        <ConfirmDialog
          open
          title={CONFIRM[confirm].title}
          description={CONFIRM[confirm].description}
          confirmLabel={CONFIRM[confirm].label}
          tone={CONFIRM[confirm].tone}
          loading={decide.isPending}
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            decide.mutate(
              { id: tester.id, status: confirm },
              {
                onSuccess: (updated) => {
                  push({ tone: "success", title: CONFIRM[confirm].toast });
                  setConfirm(null);
                  onDecided(updated);
                },
                onError: (e) => push({ tone: "error", title: "Couldn't update the application", description: errorMessage(e) }),
              }
            )
          }
        />
      )}
    </>
  );
}
