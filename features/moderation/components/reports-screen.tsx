"use client";

import { CircleCheck, Clock, Eye, Flag, MoreVertical, ShieldAlert, Siren, Trash2, User, UserPlus, X } from "lucide-react";
import { Select } from "@/components/ui/select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FilterChips } from "@/components/ui/filter-chips";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useAssignReports, useAssignToMe, useBulkReports, useModerationStats, useModerators, useReasonOptions, useReports } from "../hooks/use-moderation";
import type { Priority, ReportFilters, ReportKind, ReportReason, ReportRow, ReportScope } from "../types";
import { AssignDialog } from "./assign-dialog";
import { useReportActions } from "./report-dialogs";
import { ReportedMember } from "./reported-member";
import { KindIcon, KindPill, PRIORITY_DOT, PriorityBadge, ReportsCount, ReportStatusBadge, timeAgo, FieldLabel } from "./shared";
import { KIND_PLURAL, PRIORITY_LABEL, REASON_LABEL, ref } from "../data/labels";

const KINDS: ReportKind[] = ["post", "reply", "message", "profile"];
const REASONS: ReportReason[] = ["harassment", "spam", "impersonation", "privacy", "misinformation", "off_topic", "other"];
const PRIORITIES: Priority[] = ["high", "normal", "low"];
const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;

export function ModerationKpis() {
  const { data, isPending } = useModerationStats();
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Open reports" loading={isPending} value={String(data?.openReports ?? "")} icon={Flag} tone="brand" trend={{ changePercent: data?.openChange ?? 0, periodLabel: "vs yesterday" }} trendText={`+${data?.openChange ?? 0}`} />
      <StatCard label="Urgent today" loading={isPending} value={String(data?.needsHuman ?? "")} icon={ShieldAlert} tone="pink" trend={{ changePercent: data?.needsHumanChange ?? 0, periodLabel: "vs yesterday" }} trendText={`+${data?.needsHumanChange ?? 0}`} />
      <StatCard label="Median time to act" loading={isPending} value={`${data?.medianMinutes ?? 0}m`} icon={Clock} tone="success" trend={{ changePercent: data?.medianFasterBy ?? 0, periodLabel: "vs last week" }} trendText={`${data?.medianFasterBy ?? 0}m faster`} />
      <StatCard label="Actions this week" loading={isPending} value={String(data?.actionsThisWeek ?? "")} icon={CircleCheck} tone="warning" trend={{ changePercent: data?.actionsChange ?? 0, periodLabel: "vs last week" }} trendText={`+${data?.actionsChange ?? 0}`} />
    </div>
  );
}

export function ReportsScreen() {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const actions = useReportActions();
  const assign = useAssignToMe();
  const bulk = useBulkReports();
  const assignTo = useAssignReports();
  const mods = useModerators();
  const canAssignOthers = mods.isOwner;
  /** Report ids in the Assign dialog, with the current assignee when it's a single case. */
  const [assigning, setAssigning] = useState<{ ids: string[]; currentId: string | null } | null>(null);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<ReportFilters, "search">>({ scope: "all", kind: "all", reason: "all", priority: "all", page: 1, pageSize: 10 });
  const { data, isPending } = useReports({ ...f, search: debounced });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<"dismissed" | "removed" | null>(null);
  /** Settings › Safety reason for bulk remove ("" = the one that fits the selection). */
  const [bulkReason, setBulkReason] = useState("");
  const reasons = useReasonOptions();
  const rows = data?.items ?? [];
  const now = data?.now ?? 0;
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const patch = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, page: 1, ...p }));
    setSelected(new Set());
  };
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const menu = (r: ReportRow): DropdownMenuItem[] => {
    const done = r.status === "resolved";
    const isProfile = r.kind === "profile";
    return [
      { id: "open", label: "Open the case", icon: icon(Eye), onSelect: () => router.push(`/community/moderation/reports/${r.id}`) },
      { id: "assign", label: "Assign to me", icon: icon(User), disabled: done || r.assigneeId === mods.meId, onSelect: () => actions.assignToMe(r) },
      ...(canAssignOthers
        ? [{ id: "assign-to", label: "Assign to an admin…", icon: icon(UserPlus), disabled: done, onSelect: () => setAssigning({ ids: [r.id], currentId: r.assigneeId }) }]
        : []),
      ...(r.author.memberId
        ? [{ id: "profile", label: "Open her profile", icon: icon(User), divider: true, onSelect: () => router.push(`/members/${r.author.memberId}`) }]
        : []),
      { id: "warn", label: "Warn the member", icon: icon(Flag), divider: true, disabled: done, onSelect: () => actions.start("warned", r) },
      { id: "suspend", label: "Suspend the member", icon: icon(Clock), disabled: done, onSelect: () => actions.start("suspended", r) },
      { id: "remove", label: isProfile ? "Remove the profile content" : "Remove the content", tone: "danger", icon: icon(Trash2), disabled: done, onSelect: () => actions.start("removed", r) },
      { id: "dismiss", label: "Dismiss the report", icon: icon(CircleCheck), divider: true, disabled: done, onSelect: () => actions.start("dismissed", r) },
    ];
  };

  const columns: DataTableColumn<ReportRow>[] = [
    {
      id: "select",
      headerClassName: "w-10",
      header: (
        <Checkbox
          aria-label="Select all reports on this page"
          checked={allOnPage}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              rows.forEach((r) => (allOnPage ? next.delete(r.id) : next.add(r.id)));
              return next;
            })
          }
        />
      ),
      cell: (r) => <Checkbox aria-label={`Select ${ref(r)}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />,
    },
    {
      id: "content",
      header: "Reported content",
      cell: (r) => (
        <Link href={`/community/moderation/reports/${r.id}`} className="group block max-w-[280px]">
          <span className="block text-xs text-ink-subtle">{ref(r)}</span>
          <span className="mt-0.5 block truncate text-[15px] font-medium text-ink group-hover:text-brand-500">{r.excerpt}</span>
          <span className="mt-0.5 block truncate text-xs text-ink-subtle">{r.place}</span>
        </Link>
      ),
    },
    { id: "member", header: "Reported member", cell: (r) => <ReportedMember report={r} /> },
    { id: "kind", header: "Kind", cell: (r) => <KindPill kind={r.kind} /> },
    {
      id: "reason",
      header: "Reason",
      cell: (r) =>
        r.reason === "threat" ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-danger">
            <Siren className="size-3.5" aria-hidden /> Threats
          </span>
        ) : (
          <span className="whitespace-nowrap">{REASON_LABEL[r.reason]}</span>
        ),
    },
    { id: "reports", header: "Reports", cell: (r) => <ReportsCount count={r.reporters.length} /> },
    { id: "priority", header: "Priority", cell: (r) => <PriorityBadge priority={r.priority} /> },
    {
      id: "status",
      header: "Status",
      cell: (r) => {
        const who = mods.find(r.assigneeId);
        return (
          <span className="flex flex-col items-start gap-1">
            <ReportStatusBadge status={r.status} />
            <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-subtle" title={`Raised ${timeAgo(r.raisedAt, now).toLowerCase()}`}>
              {who ? (
                <>
                  <Avatar name={who.name} src={who.avatarUrl} className="size-4" />
                  {who.short}
                </>
              ) : (
                "Unassigned"
              )}
            </span>
          </span>
        );
      },
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (r) => (
        <span className="flex items-center gap-1">
          <Link href={`/community/moderation/reports/${r.id}`} aria-label={`Open ${ref(r)}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </Link>
          <DropdownMenu
            label={`Actions for ${ref(r)}`}
            width={240}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={menu(r)}
          />
        </span>
      ),
    },
  ];

  const ids = [...selected];
  // Bulk remove defaults to the reason most of the selected cases were reported for.
  const pickedReasons = (data?.items ?? []).filter((r) => selected.has(r.id)).map((r) => r.reasonLabel);
  const commonReason = pickedReasons.sort((a, b) => pickedReasons.filter((x) => x === b).length - pickedReasons.filter((x) => x === a).length)[0];
  const defaultBulkReason = reasons.match(commonReason);
  const filtering = debounced || f.kind !== "all" || f.reason !== "all" || f.priority !== "all";

  return (
    <div className="space-y-6">
      <ModerationKpis />

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm text-white">
          <span className="mr-2 font-medium">{selected.size} selected</span>
          <button
            type="button"
            disabled={assign.isPending}
            onClick={() =>
              assign.mutate(ids, {
                onSuccess: (n) => {
                  toast({ tone: "success", title: `${n} assigned to you`, description: n < ids.length ? `${ids.length - n} were already yours or resolved.` : undefined });
                  setSelected(new Set());
                },
              })
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/20 px-3 hover:bg-white/10"
          >
            <User className="size-4" aria-hidden /> Assign to me
          </button>
          {canAssignOthers && (
            <button
              type="button"
              onClick={() => setAssigning({ ids, currentId: null })}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/20 px-3 hover:bg-white/10"
            >
              <UserPlus className="size-4" aria-hidden /> Assign to…
            </button>
          )}
          <button type="button" onClick={() => setConfirm("dismissed")} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/20 px-3 hover:bg-white/10">
            <CircleCheck className="size-4" aria-hidden /> Dismiss
          </button>
          <button type="button" onClick={() => {
              setBulkReason("");
              setConfirm("removed");
            }} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/20 px-3 hover:bg-white/10">
            <Trash2 className="size-4" aria-hidden /> Remove content
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto inline-flex items-center gap-1 text-white/80 hover:text-white">
            Clear <X className="size-4 sm:hidden" aria-hidden />
          </button>
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <FilterChips<ReportScope>
          ariaLabel="Which reports"
          value={f.scope}
          onChange={(scope) => patch({ scope })}
          options={[
            { value: "all", label: "All", count: data?.scopeCounts.all },
            { value: "unassigned", label: "Unassigned", count: data?.scopeCounts.unassigned },
            { value: "mine", label: "Assigned to me", count: data?.scopeCounts.mine },
            { value: "resolved", label: "Resolved", count: data?.scopeCounts.resolved },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search reports"
            placeholder="Search by member, space or case ID"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setF((x) => ({ ...x, page: 1 }));
            }}
            wrapperClassName="w-full lg:w-auto lg:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Kind"
            value={f.kind}
            onChange={(kind) => patch({ kind })}
            trigger={f.kind === "all" ? "Kind" : KIND_PLURAL[f.kind]}
            className="w-auto min-w-[100px]"
            menuClassName="w-[260px]"
            align="end"
            options={[
              { value: "all", label: "Everything", count: data?.kindCounts.all },
              ...KINDS.map((k, i) => ({ value: k, label: KIND_PLURAL[k], count: data?.kindCounts[k], icon: <KindIcon kind={k} />, divider: i === 0 })),
            ]}
          />
          <OptionPicker
            label="Reason"
            value={f.reason}
            onChange={(reason) => patch({ reason })}
            trigger={f.reason === "all" ? "Reason" : REASON_LABEL[f.reason]}
            className="w-auto min-w-[110px]"
            menuClassName="w-[280px]"
            align="end"
            options={[
              { value: "all", label: "Any reason" },
              {
                value: "threat",
                label: "Threats",
                description: "Threats of violence or harm",
                count: data?.reasonCounts.threat,
                divider: true,
                icon: (
                  <span className="flex size-8 items-center justify-center rounded-lg bg-danger-soft text-danger">
                    <Siren className="size-4" aria-hidden />
                  </span>
                ),
              },
              ...REASONS.map((r, i) => ({ value: r, label: REASON_LABEL[r], count: data?.reasonCounts[r], divider: i === 0 })),
            ]}
          />
          <button
            type="button"
            aria-pressed={f.reason === "threat"}
            onClick={() => patch({ reason: f.reason === "threat" ? "all" : "threat" })}
            className={cn(
              "inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm transition-colors",
              f.reason === "threat" ? "border-danger bg-danger text-white" : "border-line bg-white text-ink hover:border-danger hover:text-danger"
            )}
          >
            <Siren className="size-4" aria-hidden />
            Threats
            {data && (
              <span className={cn("rounded-full px-1.5 text-xs", f.reason === "threat" ? "bg-white/20" : "bg-danger-soft text-danger")}>{data.reasonCounts.threat}</span>
            )}
          </button>
          <OptionPicker
            label="Priority"
            value={f.priority}
            onChange={(priority) => patch({ priority })}
            trigger={f.priority === "all" ? "Priority" : `Priority: ${PRIORITY_LABEL[f.priority]}`}
            className="w-auto min-w-[110px]"
            menuClassName="w-[240px]"
            align="end"
            options={[
              { value: "all", label: "Any priority" },
              ...PRIORITIES.map((p) => ({
                value: p,
                label: PRIORITY_LABEL[p],
                count: data?.priorityCounts[p],
                icon: <span aria-hidden className={cn("size-2.5 rounded-full", PRIORITY_DOT[p])} />,
              })),
            ]}
          />
        </div>

        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={rows}
            getRowId={(r) => r.id}
            isLoading={isPending}
            minWidth={1180}
            emptyState={filtering ? "No reports match these filters." : f.scope === "mine" ? "Nothing is assigned to you." : "No reports here. The queue is clear."}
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

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "removed" ? `Remove content for ${selected.size} ${selected.size === 1 ? "report" : "reports"}?` : `Dismiss ${selected.size} ${selected.size === 1 ? "report" : "reports"}?`}
        description={
          confirm === "removed"
            ? "Each post, reply or message is taken down and its author is told why. Reporters are told it was dealt with. Every removal is written to the action log."
            : "The content stays up and nothing happens to the authors. Reporters are told a human looked and found nothing wrong. Each dismissal is written to the action log."
        }
        confirmLabel={confirm === "removed" ? "Remove content" : "Dismiss reports"}
        tone={confirm === "removed" ? "danger" : "primary"}
        loading={bulk.isPending}
        confirmDisabled={confirm === "removed" && !reasons.options.length}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          confirm &&
          bulk.mutate(
            { ids, action: confirm, reasonId: confirm === "removed" ? bulkReason || defaultBulkReason : undefined },
            {
              onSuccess: (n) => {
                toast({
                  tone: "success",
                  title: confirm === "removed" ? `${n} ${n === 1 ? "item" : "items"} removed` : `${n} ${n === 1 ? "report" : "reports"} dismissed`,
                  description: n < ids.length ? `${ids.length - n} were already resolved.` : "Written to the action log",
                });
                setConfirm(null);
                setSelected(new Set());
              },
              onError: (e) => toast({ tone: "error", title: "Couldn’t complete that", description: e instanceof Error ? e.message : "Please try again." }),
            }
          )
        }
      >
        {confirm === "removed" && (
          <div className="mt-4 text-left">
            <FieldLabel htmlFor="bulk-reason">Reason</FieldLabel>
            <Select id="bulk-reason" value={bulkReason || defaultBulkReason} onChange={(e) => setBulkReason(e.target.value)} options={reasons.options} disabled={!reasons.options.length} />
            <p className="mt-1.5 text-xs text-ink-subtle">
              {reasons.options.length || reasons.loading ? "Every author is told this reason. From Settings › Safety." : "Add report reasons in Settings › Safety first."}
            </p>
          </div>
        )}
      </ConfirmDialog>
      <AssignDialog
        open={assigning !== null}
        ids={assigning?.ids ?? []}
        currentId={assigning?.currentId}
        load={mods.openByAssignee}
        pending={assignTo.isPending}
        onCancel={() => setAssigning(null)}
        onConfirm={(assigneeId) =>
          assigning &&
          assignTo.mutate(
            { ids: assigning.ids, assigneeId },
            {
              onSuccess: (n) => {
                const who = assigneeId === mods.meId ? "you" : (mods.find(assigneeId)?.short ?? "them");
                const skipped = assigning.ids.length - n;
                toast({
                  tone: "success",
                  title: assigning.ids.length === 1 ? `${assigning.ids[0]} assigned to ${who}` : `${n} ${n === 1 ? "report" : "reports"} assigned to ${who}`,
                  description: skipped > 0 ? `${skipped} ${skipped === 1 ? "was" : "were"} already theirs or resolved.` : assigneeId === mods.meId ? undefined : `${who} will see ${n === 1 ? "it" : "them"} under Assigned to me.`,
                });
                setAssigning(null);
                setSelected(new Set());
              },
              onError: (e) => toast({ tone: "error", title: "Couldn’t assign", description: e instanceof Error ? e.message : "Please try again." }),
            }
          )
        }
      />
      {actions.dialogs}
    </div>
  );
}
