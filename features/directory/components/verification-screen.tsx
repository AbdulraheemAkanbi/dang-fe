"use client";

import { Award, Ban, Clock, Eye, MoreVertical, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { FilterChips } from "@/components/ui/filter-chips";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useVerificationQueue } from "../hooks/use-directory";
import type { Business, VerificationFilters, VerificationState, WaitingFilter } from "../types";
import { useBusinessActions } from "./business-dialogs";
import { BusinessCell, dateShort, daysAgoLabel, useFilterOptions, waitingDays, WaitingPill } from "./shared";

const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;
const WAITING_LABEL: Record<WaitingFilter, string> = { any: "Any", "2": "Over 2 days", "5": "Over 5 days", "7": "Over 7 days" };

export function VerificationScreen() {
  const router = useRouter();
  const actions = useBusinessActions();
  const pickers = useFilterOptions();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<VerificationFilters, "search">>({ state: "pending", industry: "", waiting: "any", page: 1, pageSize: 10 });
  const { data, isPending } = useVerificationQueue({ ...f, search: debounced });
  const now = data?.now ?? 0;
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));
  const href = (b: Business) => `/directory/${b.verification?.id || b.id}?from=verification`;
  const rejected = f.state === "rejected";

  const columns: DataTableColumn<Business>[] = [
    {
      id: "business",
      header: "Business",
      cell: (b) => (
        <Link href={href(b)} className="block max-w-[300px]">
          <BusinessCell b={b} tick={false} />
        </Link>
      ),
    },
    {
      id: "checking",
      header: "What is being checked",
      cell: (b) => (
        <span className={cn("block max-w-[340px] truncate", rejected ? "text-danger" : "text-ink-muted")}>{rejected ? b.verification?.note : b.verification?.checking}</span>
      ),
    },
    {
      id: "submitted",
      header: "Submitted",
      cell: (b) => {
        const v = b.verification;
        if (!v) return null;
        if (v.state === "rejected") return <span className="whitespace-nowrap">{dateShort(v.closedAt ?? v.submittedAt)}</span>;
        if (v.state === "changes") return <span className="whitespace-nowrap">Sent {daysAgoLabel(v.closedAt ?? v.submittedAt, now).toLowerCase()}</span>;
        return <span className="whitespace-nowrap">{daysAgoLabel(v.submittedAt, now)}</span>;
      },
    },
    {
      id: "waiting",
      header: "Waiting",
      cell: (b) => (rejected ? <span className="text-ink-subtle">Closed</span> : <WaitingPill days={waitingDays(b, now)} />),
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (b) => (
        <span className="flex items-center gap-1">
          <Link href={href(b)} aria-label={`Open ${b.name}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </Link>
          <DropdownMenu
            label={`Actions for ${b.name}`}
            width={220}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={
              rejected
                ? [{ id: "open", label: "Open the submission", icon: icon(Eye), onSelect: () => router.push(href(b)) }]
                : [
                    { id: "open", label: "Open and check it", icon: icon(Eye), onSelect: () => router.push(href(b)) },
                    { id: "verify", label: "Verify", divider: true, icon: icon(Award), onSelect: () => actions.start("verify", b) },
                    { id: "changes", label: "Ask for changes", icon: icon(Pencil), onSelect: () => actions.start("changes", b) },
                    { id: "reject", label: "Reject", tone: "danger", divider: true, icon: icon(Ban), onSelect: () => actions.start("reject", b) },
                  ]
            }
          />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="flex items-center gap-3 px-5 py-4 text-sm text-ink-muted">
        <Clock className="size-4 shrink-0" aria-hidden />
        A verified tick means somebody checked the CAC number and the business is real. It does not mean DANG recommends them.
      </Card>

      <Card className="p-5 sm:p-6">
        <FilterChips<VerificationState>
          ariaLabel="Verification state"
          value={f.state}
          onChange={(state) => patch({ state, waiting: "any" })}
          options={[
            { value: "pending", label: "Pending", count: data?.stateCounts.pending },
            { value: "changes", label: "Needs changes", count: data?.stateCounts.changes },
            { value: "rejected", label: "Rejected", count: data?.stateCounts.rejected },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search submissions"
            placeholder="Search a business or an owner"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Industry"
            value={f.industry}
            onChange={(industry) => patch({ industry })}
            trigger={f.industry || "Industry"}
            className="w-auto min-w-[120px]"
            menuClassName="w-[260px]"
            align="end"
            searchPlaceholder="Search industries"
            options={pickers.industries}
          />
          {!rejected && (
            <OptionPicker
              label="Waiting"
              value={f.waiting}
              onChange={(waiting) => patch({ waiting })}
              trigger={f.waiting === "any" ? "Waiting" : WAITING_LABEL[f.waiting]}
              className="w-auto min-w-[110px]"
              menuClassName="w-[220px]"
              align="end"
              options={(["any", "2", "5", "7"] as const).map((w) => ({
                value: w,
                label: WAITING_LABEL[w],
                count: w === "any" ? data?.stateCounts[f.state] : data?.waitingCounts[w],
                divider: w === "2",
                icon: w === "5" || w === "7" ? <span aria-hidden className={cn("size-2.5 rounded-full", w === "5" ? "bg-[#c2701f]" : "bg-danger")} /> : undefined,
              }))}
            />
          )}
        </div>

        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={data?.items ?? []}
            getRowId={(b) => b.verification?.id || b.id}
            isLoading={isPending}
            minWidth={900}
            emptyState={
              debounced || f.industry || f.waiting !== "any"
                ? "Nothing matches these filters."
                : f.state === "pending"
                  ? "Nothing is waiting on you."
                  : f.state === "changes"
                    ? "Nobody has been asked for changes."
                    : "Nothing has been rejected."
            }
          />
        </div>
        {data && data.totalItems > 0 && (
          <div className="mt-5">
            <TableFooter
              page={data.page}
              totalPages={data.totalPages}
              pageSize={data.pageSize}
              onPageChange={(page) => setF((x) => ({ ...x, page }))}
              onPageSizeChange={(pageSize) => patch({ pageSize })}
            />
          </div>
        )}
      </Card>
      {actions.dialogs}
    </div>
  );
}
