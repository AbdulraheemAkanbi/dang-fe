"use client";

import { Eye } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DateFilter } from "@/components/ui/date-filter";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useRowSelection } from "../../features/learning-hub/hooks/use-row-selection";
import { useUrlFilters } from "../../features/learning-hub/hooks/use-url-filters";
import { formatShortDate } from "@/lib/format";
import { TIER_OPTIONS } from "../../features/learning-hub/data/options";
import { useLearners } from "../../features/learning-hub/hooks/use-learning-hub";
import {
  learnerFiltersSchema,
  type LearnerFilters,
} from "../../features/learning-hub/schemas/learners-filters.schema";
import type { Learner } from "@/features/learning-hub/types";
import { LearnerStatusBadge, TierBadge } from "./status-badge";

const STATUS_OPTIONS = [
  { value: "completed", label: "Completed" },
  { value: "in_progress", label: "In Progress" },
  { value: "not_started", label: "Not Started" },
];

export function LearnersTab() {
  const { courseId } = useParams<{ courseId: string }>();
  const { filters, update } = useUrlFilters<LearnerFilters>(
    learnerFiltersSchema
  ) as {
    filters: {
      search: string;
      status: "" | "completed" | "in_progress" | "not_started";
      tier: "" | "free" | "insider" | "inner_circle";
      enrolledOn: string;
      page: number;
      pageSize: 10 | 20 | 50;
    };
    update: (newFilters: Partial<typeof filters>) => void;
  };
  const { data, isLoading, isError, refetch } = useLearners(courseId, filters);
  const rows = data?.items ?? [];
  const selection = useRowSelection(rows.map((r) => r.id));

  const [search, setSearch] = useState(filters.search);
  const debounced = useDebouncedValue(search);
  useEffect(() => {
    if (debounced !== filters.search) update({ search: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const columns: DataTableColumn<Learner>[] = [
    {
      id: "select",
      className: "w-10",
      header: (
        <Checkbox
          aria-label="Select all learners"
          checked={selection.allSelected}
          ref={(el) => {
            if (el) el.indeterminate = selection.someSelected;
          }}
          onChange={selection.toggleAll}
        />
      ),
      cell: (l) => (
        <Checkbox
          aria-label={`Select ${l.name}`}
          checked={selection.isSelected(l.id)}
          onChange={() => selection.toggle(l.id)}
        />
      ),
    },
    {
      id: "member",
      header: "Member",
      cell: (l) => (
        <div className="flex items-center gap-3">
          <Avatar name={l.name} src={l.avatarUrl} className="size-10" />
          <div>
            <p className="font-medium text-ink">{l.name}</p>
            <p className="text-[13px] text-ink-muted">{l.username}</p>
          </div>
        </div>
      ),
    },
    {
      id: "tier",
      header: "Membership tier",
      cell: (l) => <TierBadge tier={l.tier} />,
    },
    {
      id: "enrolled",
      header: "Enrolled on",
      cell: (l) => formatShortDate(l.enrolledAt),
    },
    {
      id: "progress",
      header: "Progress",
      cell: (l) => (
        <div className="space-y-1.5">
          <span className="text-[15px] text-ink">{l.progress}%</span>
          <ProgressBar value={l.progress} label={`${l.name} progress`} />
        </div>
      ),
    },
    {
      id: "activity",
      header: "Last activity",
      cell: (l) => formatShortDate(l.lastActivityAt),
    },
    {
      id: "status",
      header: "Status",
      cell: (l) => <LearnerStatusBadge status={l.status} />,
    },
    {
      id: "view",
      header: <span className="sr-only">View member</span>,
      cell: (l) => (
        // TODO: /members/:id lands with the Members module
        <Link
          href={`/members/${l.id}`}
          aria-label={`View ${l.name}`}
          className="text-ink-subtle hover:text-ink"
        >
          <Eye className="size-5" />
        </Link>
      ),
    },
  ];

  return (
    <Card className="space-y-5 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          aria-label="Search learners"
          placeholder="Search by name or username"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          wrapperClassName="min-w-[220px] flex-1"
        />
        <Select
          variant="filter"
          aria-label="Filter by status"
          placeholder="Status"
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(e) =>
            update({ status: e.target.value as LearnerFilters["status"] })
          }
        />
        <Select
          variant="filter"
          aria-label="Filter by membership tier"
          placeholder="Membership tier"
          options={TIER_OPTIONS}
          value={filters.tier}
          onChange={(e) =>
            update({ tier: e.target.value as LearnerFilters["tier"] })
          }
        />
        <DateFilter
          label="Enrollment Date"
          value={filters.enrolledOn}
          onChange={(enrolledOn) => update({ enrolledOn })}
        />
      </div>

      {isError ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          Couldn’t load learners.{" "}
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-medium text-brand-500 hover:underline"
          >
            Try again
          </button>
        </p>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(l) => l.id}
          isLoading={isLoading}
          skeletonRows={filters.pageSize}
          emptyState="No learners match your filters."
        />
      )}

      <TableFooter
        page={data?.page ?? filters.page}
        totalPages={data?.totalPages ?? 1}
        pageSize={filters.pageSize}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
    </Card>
  );
}
