"use client";

import { ArrowUpRight, CircleCheck, Eye, HeartHandshake, LifeBuoy, MoreVertical, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useSignals } from "../hooks/use-moderation";
import type { CrisisSignal, CrisisStatus } from "../types";
import { useCrisisActions } from "./crisis-dialogs";
import { AnonymousPill, CRISIS_STATUS, CrisisStatusBadge, ModeratorChip, timeAgo } from "./shared";
import { ref } from "../data/labels";

const icon = (Icon: typeof Eye) => <Icon className="size-4" aria-hidden />;

export function CrisisScreen() {
  const router = useRouter();
  const actions = useCrisisActions();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [status, setStatus] = useState<CrisisStatus | "all">("all");
  const { data, isPending } = useSignals({ search: debounced, status });
  const now = data?.now ?? 0;

  const columns: DataTableColumn<CrisisSignal>[] = [
    {
      id: "what",
      header: "What was flagged",
      cell: (s) => (
        <Link href={`/community/moderation/crisis/${s.id}`} className="group block max-w-[380px]">
          <span className="flex items-center gap-2 text-xs text-ink-subtle">
            {ref(s)} {s.anonymous && <AnonymousPill />}
          </span>
          <span className="mt-1 block truncate text-[15px] font-medium text-ink group-hover:text-brand-500">{s.text}</span>
          <span className="mt-0.5 block text-xs text-ink-subtle">
            {s.source} · {s.space}
          </span>
        </Link>
      ),
    },
    { id: "signal", header: "Signal", cell: (s) => <span className="text-ink-muted">{s.signal}</span> },
    { id: "flagged", header: "Flagged", cell: (s) => <span className="whitespace-nowrap">{timeAgo(s.flaggedAt, now)}</span> },
    { id: "status", header: "Status", cell: (s) => <CrisisStatusBadge status={s.status} /> },
    { id: "by", header: "Looked at by", cell: (s) => <ModeratorChip id={s.lookedAtById} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-20",
      cell: (s) => (
        <span className="flex items-center gap-1">
          <Link href={`/community/moderation/crisis/${s.id}`} aria-label={`Open ${ref(s)}`} className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
            <Eye className="size-4" aria-hidden />
          </Link>
          <DropdownMenu
            label={`Actions for ${ref(s)}`}
            width={240}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={[
              { id: "open", label: "Open the signal", icon: icon(Eye), onSelect: () => router.push(`/community/moderation/crisis/${s.id}`) },
              { id: "assign", label: "Assign to me", icon: icon(User), onSelect: () => actions.assignToMe(s) },
              { id: "checkin", label: "Send a check-in", icon: icon(Sparkles), divider: true, onSelect: () => actions.start("checkin", s, now) },
              { id: "resources", label: "Share support resources", icon: icon(LifeBuoy), onSelect: () => actions.start("resources", s, now) },
              { id: "checked", label: "Mark as checked in", icon: icon(CircleCheck), disabled: s.status !== "needs_human", onSelect: () => actions.markCheckedIn(s) },
              { id: "escalate", label: "Escalate to Ifedayo", icon: icon(ArrowUpRight), divider: true, onSelect: () => actions.start("escalate", s, now) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex gap-3 rounded-xl bg-brand-50 p-4 text-brand-700">
        <HeartHandshake className="mt-0.5 size-5 shrink-0 text-brand-500" aria-hidden />
        <div className="text-sm">
          <p className="font-medium">These are people, not cases.</p>
          <p className="mt-1 leading-6 text-brand-700/90">
            The system flags language, not intent, and it gets it wrong. Read the whole post before you do anything. Checking in is the right first move, and nothing here removes a post or tells the member
            they were flagged.
          </p>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Search signals"
            placeholder="Search signals"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            wrapperClassName="w-full sm:w-auto sm:flex-1"
            className="h-11"
          />
          <OptionPicker
            label="Status"
            value={status}
            onChange={setStatus}
            trigger={status === "all" ? "Status" : status === "needs_human" ? "Urgent only" : CRISIS_STATUS[status].label}
            className="w-auto min-w-[110px]"
            menuClassName="w-[240px]"
            align="end"
            options={[
              { value: "all", label: "Everything", count: data?.counts.all },
              ...(["needs_human", "checked_in", "closed"] as const).map((k, i) => ({
                value: k,
                label: k === "needs_human" ? "Urgent only" : CRISIS_STATUS[k].label,
                count: data?.counts[k],
                divider: i === 0,
                icon: <span aria-hidden className={cn("size-2.5 rounded-full", CRISIS_STATUS[k].dot)} />,
              })),
            ]}
          />
        </div>
        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={data?.items ?? []}
            getRowId={(s) => s.id}
            isLoading={isPending}
            minWidth={1000}
            emptyState={debounced || status !== "all" ? "No signals match." : "Nothing has been flagged."}
          />
        </div>
      </Card>
      {actions.dialogs}
    </div>
  );
}
