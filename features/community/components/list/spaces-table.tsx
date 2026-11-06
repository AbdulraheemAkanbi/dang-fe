"use client";

import { Eye } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { useRowSelection } from "../../../learning-hub/hooks/use-row-selection";
import type { Space } from "../../type";
import { SpaceStatusBadge } from "./space-status-badge";

interface SpacesTableProps {
  spaces: readonly Space[];
  isLoading: boolean;
  pageSize: number;
}

export function SpacesTable({ spaces, isLoading, pageSize }: SpacesTableProps) {
  const selection = useRowSelection(spaces.map((s) => s.id));

  const columns: readonly DataTableColumn<Space>[] = [
    {
      id: "select",
      header: (
        <Checkbox
          aria-label="Select all spaces"
          checked={selection.allSelected}
          ref={(el) => {
            if (el) el.indeterminate = selection.someSelected;
          }}
          onChange={selection.toggleAll}
        />
      ),
      className: "w-10",
      headerClassName: "w-10",
      cell: (s) => (
        <Checkbox
          aria-label={`Select ${s.name}`}
          checked={selection.isSelected(s.id)}
          onChange={() => selection.toggle(s.id)}
        />
      ),
    },
    {
      id: "space",
      header: "All Spaces",
      cell: (s) => (
        <Link
          href={`/community/spaces/${s.id}`}
          className="flex items-center gap-3"
        >
          <Image
            src={s.coverUrl} unoptimized={!s.coverUrl.startsWith("/")}
            alt=""
            width={72}
            height={52}
            className="h-[52px] w-[72px] shrink-0 rounded-md object-cover"
          />
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink hover:text-brand-500">
              {s.name}
            </span>
            <span className="block max-w-[320px] truncate text-xs text-ink-muted">
              {s.description}
            </span>
          </span>
        </Link>
      ),
    },
    { id: "category", header: "Category", cell: (s) => s.category.name },
    {
      id: "members",
      header: "Members",
      className: "font-medium text-ink",
      cell: (s) => s.memberCount,
    },
    {
      id: "moderators",
      header: "Moderators",
      className: "font-medium text-ink",
      cell: (s) => s.moderatorCount,
    },
    {
      id: "status",
      header: "Status",
      cell: (s) => <SpaceStatusBadge isActive={s.isActive} />,
    },
    {
      id: "view",
      header: <span className="sr-only">View</span>,
      className: "w-12",
      cell: (s) => (
        <Link
          href={`/community/spaces/${s.id}`}
          aria-label={`View ${s.name}`}
          className="text-ink-muted hover:text-brand-500"
        >
          <Eye className="size-5" aria-hidden />
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={spaces}
      getRowId={(s) => s.id}
      isLoading={isLoading}
      skeletonRows={Math.min(pageSize, 8)}
      emptyState="No spaces match your filters."
    />
  );
}
