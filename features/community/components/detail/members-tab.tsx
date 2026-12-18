"use client";

import { MoreVertical, ShieldCheck, ShieldOff, UserMinus } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";

import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useRowSelection } from "../../../learning-hub/hooks/use-row-selection";
import { useUrlFilters } from "../../../learning-hub/hooks/use-url-filters";
import {
  formatDayMonthYear,
  formatMonthYear,
  formatRelativeLong,
} from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { FilterChips } from "@/components/ui/filter-chips";
import { SpaceStatusBadge } from "../list/space-status-badge";
import {
  useRemoveMember,
  useSetMemberRole,
  useSpaceMembers,
} from "../../hooks/use-community";
import { memberFiltersSchema } from "../../schemas/member-filters.schema";
import type { MemberRole, SpaceMember } from "../../type";

import { AddMembersDrawer } from "./add-members-drawer";
import z from "zod";
import { MembersEmptyState } from "./members-empty-state";

const ROLE_OPTIONS = [
  { value: "member", label: "Members" },
  { value: "moderator", label: "Moderators" },
] as const satisfies readonly { value: MemberRole; label: string }[];

function MembersPanel({ spaceId }: { spaceId: string }) {
  const { filters, update } = useUrlFilters(memberFiltersSchema) as {
    filters: z.infer<typeof memberFiltersSchema>;
    update: (updates: Partial<z.infer<typeof memberFiltersSchema>>) => void;
  };
  const { data, isLoading, isError, refetch } = useSpaceMembers(
    spaceId,
    filters,
  );
  const setRole = useSetMemberRole(spaceId);
  const remove = useRemoveMember(spaceId);
  const toast = useToastStore((s) => s.push);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SpaceMember | null>(null);
  const rows = data?.items ?? [];
  const selection = useRowSelection(rows.map((m) => m.id));

  const [search, setSearch] = useState(filters.search);
  const debounced = useDebouncedValue(search);
  useEffect(() => {
    if (debounced !== filters.search) update({ search: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const isModeratorView = filters.role === "moderator";

  const changeRole = (member: SpaceMember, role: MemberRole) =>
    setRole.mutate(
      { memberId: member.id, role },
      {
        onSuccess: () =>
          toast({
            tone: "success",
            title:
              role === "moderator"
                ? `${member.name} is now a moderator`
                : `${member.name} is no longer a moderator`,
          }),
        onError: () =>
          toast({ tone: "error", title: "Couldn’t update the role" }),
      },
    );

  const columns: readonly DataTableColumn<SpaceMember>[] = [
    {
      id: "select",
      header: (
        <Checkbox
          aria-label="Select all"
          checked={selection.allSelected}
          ref={(el) => {
            if (el) el.indeterminate = selection.someSelected;
          }}
          onChange={selection.toggleAll}
        />
      ),
      className: "w-10",
      headerClassName: "w-10",
      cell: (m) => (
        <Checkbox
          aria-label={`Select ${m.name}`}
          checked={selection.isSelected(m.id)}
          onChange={() => selection.toggle(m.id)}
        />
      ),
    },
    {
      id: "user",
      header: "User",
      cell: (m) => (
        <div className="flex items-center gap-3">
          <Avatar name={m.name} src={m.avatarUrl} className="size-11" />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{m.name}</p>
            <p className="truncate text-xs text-ink-muted">{m.username}</p>
          </div>
        </div>
      ),
    },
    isModeratorView
      ? {
          id: "assigned",
          header: "Date Assigned",
          cell: (m) => (m.assignedAt ? formatDayMonthYear(m.assignedAt) : "—"),
        }
      : {
          id: "joined",
          header: "Joined",
          cell: (m) => formatMonthYear(m.joinedAt),
        },

    {
      id: "active",
      header: "Last Active",
      cell: (m) =>
        m.lastActiveAt ? formatRelativeLong(m.lastActiveAt) : "Never",
    },
    {
      id: "status",
      header: "Status",
      cell: (m) => <SpaceStatusBadge isActive={m.isActive} />,
    },

    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12",
      cell: (m) => (
        <DropdownMenu
          label={`Actions for ${m.name}`}
          triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
          trigger={<MoreVertical className="size-5" aria-hidden />}
          items={[
            m.role === "member"
              ? {
                  id: "promote",
                  label: "Make moderator",
                  icon: <ShieldCheck className="size-4" aria-hidden />,
                  onSelect: () => changeRole(m, "moderator"),
                }
              : {
                  id: "demote",
                  label: "Remove as moderator",
                  icon: <ShieldOff className="size-4" aria-hidden />,
                  onSelect: () => changeRole(m, "member"),
                },
            {
              id: "remove",
              label: "Remove from space",
              tone: "danger",
              icon: <UserMinus className="size-4" aria-hidden />,
              onSelect: () => setRemoving(m),
            },
          ]}
        />
      ),
    },
  ];

  const counts = data?.counts;

  return (
    <>
      <Card className="space-y-5 p-4">
        <SegmentedControl
          ariaLabel="Member type"
          value={filters.role}
          onChange={(role) => update({ role })}
          options={ROLE_OPTIONS}
          className="w-fit"
        />
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search by name or username"
            placeholder="Search by name or username"
            wrapperClassName="w-full max-w-sm flex-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <FilterChips
            ariaLabel="Filter by status"
            value={filters.status}
            onChange={(status) => update({ status })}
            options={[
              { value: "all", label: "All", count: counts?.all },
              { value: "active", label: "Active", count: counts?.active },
              { value: "inactive", label: "Inactive", count: counts?.inactive },
            ]}
          />

          <Button
            variant="outline-brand"
            className="ml-auto"
            onClick={() => setAdding(true)}
          >
            {isModeratorView ? "Add Moderators" : "Add Members"}
          </Button>
        </div>

        {isError ? (
          <p className="py-12 text-center text-sm text-ink-muted">
            Couldn’t load {isModeratorView ? "moderators" : "members"}.{" "}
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
            getRowId={(m) => m.id}
            isLoading={isLoading}
            skeletonRows={Math.min(filters.pageSize, 8)}
            emptyState={
              <MembersEmptyState
                kind={isModeratorView ? "moderators" : "members"}
              />
            }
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

      <AddMembersDrawer
        open={adding}
        spaceId={spaceId}
        role={filters.role}
        onClose={() => setAdding(false)}
      />

      <ConfirmDialog
        open={removing !== null}
        title="Remove from space?"
        description={`${
          removing?.name ?? "This person"
        } will lose access to this space and its posts. You can add them back later.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast({ tone: "success", title: `${removing.name} removed` });
              setRemoving(null);
            },
            onError: () =>
              toast({
                tone: "error",
                title: "Couldn’t remove them",
                description: "Please try again.",
              }),
          });
        }}
      />
    </>
  );
}

export function MembersTab({ spaceId }: { spaceId: string }) {
  // useSearchParams (filters live in the URL) requires a Suspense boundary.
  return (
    <Suspense>
      <MembersPanel spaceId={spaceId} />
    </Suspense>
  );
}
