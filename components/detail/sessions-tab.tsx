"use client";

import { MoreVertical, StopCircle, Trash2, Video, XCircle } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DropdownMenu,
  type DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useRowSelection } from "../../features/learning-hub/hooks/use-row-selection";
import { useUrlFilters } from "../../features/learning-hub/hooks/use-url-filters";
import { formatSessionWhen } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import {
  useCourseSessions,
  useDeleteSession,
  useSessionJoinLink,
  useSetSessionStatus,
  useStartSession,
} from "../../features/learning-hub/hooks/use-learning-hub";
import { errorMessage } from "@/services/core/api-error";
import {
  sessionFiltersSchema,
  type SessionFilters,
} from "../../features/learning-hub/schemas/session-filters.schema";
import type { CourseSession } from "@/features/learning-hub/types";
import {
  SessionConfirmDialog,
  type SessionAction,
} from "./session-confirm-dialog";
import { SessionStatusBadge } from "./status-badge";

const STATUS_OPTIONS = [
  { value: "live", label: "Live" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function menuItems(
  session: CourseSession,
  request: (a: SessionAction) => void,
  room: (s: CourseSession) => void
): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [];
  if (session.status === "scheduled" || session.status === "live")
    items.push({
      id: "room",
      label: session.status === "live" ? "Open room" : "Start session",
      icon: <Video className="size-4" aria-hidden />,
      onSelect: () => room(session),
    });
  if (session.status === "live")
    items.push({
      id: "end",
      label: "End session",
      icon: <StopCircle className="size-4" aria-hidden />,
      onSelect: () => request("end"),
    });
  if (session.status === "scheduled")
    items.push({
      id: "cancel",
      label: "Cancel session",
      icon: <XCircle className="size-4" aria-hidden />,
      onSelect: () => request("cancel"),
    });
  if (session.status !== "live")
    items.push({
      id: "delete",
      label: "Delete session",
      tone: "danger",
      icon: <Trash2 className="size-4" aria-hidden />,
      onSelect: () => request("delete"),
    });
  return items;
}

export function SessionsTab() {
  const { courseId } = useParams<{ courseId: string }>();
  const pushToast = useToastStore((s) => s.push);
  const { filters, update } = useUrlFilters<SessionFilters>(
    sessionFiltersSchema
  ) as {
    filters: SessionFilters;
    update: (newFilters: Partial<SessionFilters>) => void;
  };
  const { data, isLoading, isError, refetch } = useCourseSessions(
    courseId,
    filters
  );
  const rows = data?.items ?? [];
  const selection = useRowSelection(rows.map((r) => r.id));
  const setStatus = useSetSessionStatus();
  const deleteSession = useDeleteSession();
  const start = useStartSession();
  const joinLink = useSessionJoinLink();
  /** Starting tells every enrolled learner, so it asks first; a live room just opens. */
  const room = async (s: CourseSession) => {
    if (s.status === "scheduled" && !window.confirm(`Start “${s.title}” now? Enrolled learners are told it’s live.`)) return;
    try {
      const url = await (s.status === "live" ? joinLink : start).mutateAsync(s.id);
      if (url) window.open(url, "_blank", "noopener");
      else pushToast({ tone: "error", title: "No room link yet", description: "The server didn’t send a link. Try again in a moment." });
    } catch (e) {
      pushToast({ tone: "error", title: "Couldn’t open the room", description: errorMessage(e) });
    }
  };
  const [pending, setPending] = useState<{
    action: SessionAction;
    session: CourseSession;
  } | null>(null);

  const [search, setSearch] = useState(filters.search);
  const debounced = useDebouncedValue(search);
  useEffect(() => {
    if (debounced !== filters.search) update({ search: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const confirm = async () => {
    if (!pending) return;
    const { action, session } = pending;
    try {
      if (action === "delete") {
        await deleteSession.mutateAsync({ courseId, sessionId: session.id });
        pushToast({
          tone: "success",
          title: "Session deleted",
          description: `“${session.title}” was removed from the schedule.`,
        });
      } else {
        await setStatus.mutateAsync({
          courseId,
          sessionId: session.id,
          status: action === "end" ? "completed" : "cancelled",
        });
        pushToast({
          tone: "success",
          title: action === "end" ? "Session ended" : "Session cancelled",
          description: `“${session.title}” was ${
            action === "end" ? "ended" : "cancelled"
          }.`,
        });
      }
      setPending(null);
    } catch (e) {
      pushToast({
        tone: "error",
        title: "Something went wrong",
        description: errorMessage(e),
      });
    }
  };

  const columns: DataTableColumn<CourseSession>[] = [
    {
      id: "select",
      className: "w-10",
      header: (
        <Checkbox
          aria-label="Select all sessions"
          checked={selection.allSelected}
          ref={(el) => {
            if (el) el.indeterminate = selection.someSelected;
          }}
          onChange={selection.toggleAll}
        />
      ),
      cell: (s) => (
        <Checkbox
          aria-label={`Select ${s.title}`}
          checked={selection.isSelected(s.id)}
          onChange={() => selection.toggle(s.id)}
        />
      ),
    },
    {
      id: "session",
      header: "Session",
      cell: (s) => (
        <div>
          <p className="font-medium text-ink">{s.title}</p>
          <p className="text-[13px] text-ink-muted">{s.courseTitle}</p>
        </div>
      ),
    },
    {
      id: "when",
      header: "Date & time",
      cell: (s) => formatSessionWhen(s.startsAt),
    },
    {
      id: "duration",
      header: "Duration",
      cell: (s) => `${s.durationMins} min`,
    },
    {
      id: "status",
      header: "Status",
      cell: (s) => <SessionStatusBadge status={s.status} />,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-10",
      cell: (s) => (
        <DropdownMenu
          label={`Actions for ${s.title}`}
          items={menuItems(s, (action) => setPending({ action, session: s }), (x) => void room(x))}
          triggerClassName="flex size-8 items-center justify-center rounded-md text-ink hover:bg-black/5"
          trigger={<MoreVertical className="size-4" aria-hidden />}
        />
      ),
    },
  ];

  return (
    <Card className="space-y-5 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          aria-label="Search sessions"
          placeholder="Search sessions by title or description.."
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
            update({ status: e.target.value as SessionFilters["status"] })
          }
        />
        <DateFilter
          label="Start Date"
          value={filters.startDate}
          onChange={(startDate) => update({ startDate })}
        />
      </div>
      {isError ? (
        <p className="py-12 text-center text-sm text-ink-muted">
          Couldn’t load sessions.{" "}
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
          getRowId={(s) => s.id}
          isLoading={isLoading}
          skeletonRows={filters.pageSize}
          emptyState="No live sessions yet."
        />
      )}
      <TableFooter
        page={data?.page ?? filters.page}
        totalPages={data?.totalPages ?? 1}
        pageSize={filters.pageSize}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
      <SessionConfirmDialog
        action={pending?.action ?? null}
        loading={setStatus.isPending || deleteSession.isPending}
        onConfirm={() => void confirm()}
        onCancel={() => setPending(null)}
      />
    </Card>
  );
}
