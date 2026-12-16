"use client";

import { CircleCheck, Clock, EyeOff, Hourglass, Lock, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { FilterChips } from "@/components/ui/filter-chips";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useAnonList, useAnonStats, useModerators } from "../hooks/use-moderation";
import type { AnonFilters, AnonFlag, AnonPost, AnonScope, AnonWait } from "../types";
import { useAnonActions } from "./anon-dialogs";
import { timeAgo } from "./shared";
import { ANON_FLAG_LABEL, PROMISE_HOURS, ref, REJECT_REASON_LABEL } from "../data/labels";

const WAIT_LABEL: Record<AnonWait, string> = { any: "Any time", under1h: "Under an hour", "1to3h": "1 to 3 hours", "3to6h": "3 to 6 hours", over6h: "Over 6 hours" };

/** "5h", "22m", "1h 40m". */
export function shortDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m && h < 3 ? `${h}h ${m}m` : `${h}h`;
}

export function AnonFlagTag({ flag }: { flag: AnonFlag }) {
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        flag === "check" ? "bg-warning-soft text-[#a86412]" : "bg-surface-page text-ink-muted"
      )}
    >
      {ANON_FLAG_LABEL[flag]}
    </span>
  );
}

function HiddenAuthor() {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-ink-subtle">
      <span className="flex size-7 items-center justify-center rounded-full bg-surface-page" aria-hidden>
        <EyeOff className="size-3.5" />
      </span>
      Hidden
    </span>
  );
}

function AnonKpis() {
  const { data, isPending } = useAnonStats();
  const cleared = data?.waiting === 0;
  const oldest = data?.oldestMinutes ?? null;
  const late = oldest !== null && oldest >= PROMISE_HOURS * 60;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Waiting now"
        loading={isPending}
        value={String(data?.waiting ?? "")}
        icon={Hourglass}
        tone={cleared ? "success" : "pink"}
        trend={{ changePercent: cleared ? 1 : (data?.waitingChange ?? 0), periodLabel: cleared ? "nothing waiting" : "vs yesterday" }}
        trendText={cleared ? "cleared" : `+${data?.waitingChange ?? 0}`}
      />
      <StatCard
        label="Oldest waiting"
        loading={isPending}
        value={oldest === null ? "—" : shortDuration(oldest)}
        icon={Clock}
        tone="success"
        trend={{ changePercent: late ? -1 : 1, periodLabel: `promise is ${PROMISE_HOURS} hours` }}
        trendText={oldest === null ? "—" : late ? "over the promise" : `under ${PROMISE_HOURS}h`}
      />
      <StatCard label="Approved this week" loading={isPending} value={String(data?.approvedThisWeek ?? "")} icon={CircleCheck} tone="success" trend={{ changePercent: data?.approvedChange ?? 0, periodLabel: "vs last month" }} trendText={`+${data?.approvedChange ?? 0}`} />
      <StatCard label="Rejected this week" loading={isPending} value={String(data?.rejectedThisWeek ?? "")} icon={Trash2} tone="brand" trend={{ changePercent: data?.rejectedChange ?? 0, periodLabel: "vs last month" }} trendText={`+${data?.rejectedChange ?? 0}`} />
    </div>
  );
}

export function AnonScreen() {
  const actions = useAnonActions();
  const mods = useModerators();
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [f, setF] = useState<Omit<AnonFilters, "search">>({ scope: "waiting", space: "", wait: "any", flag: "all", page: 1, pageSize: 10 });
  const { data, isPending } = useAnonList({ ...f, search: debounced });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [howOpen, setHowOpen] = useState(false);
  const rows = data?.items ?? [];
  // The API lists the spaces with posts in this tab; fall back to the spaces on this page.
  const spaces = data?.spaces.length ? data.spaces : [...new Map(rows.filter((r) => r.spaceId).map((r) => [r.spaceId!, { id: r.spaceId!, name: r.space }])).values()];
  const now = data?.now ?? 0;
  const deciding = f.scope === "waiting" || f.scope === "flagged";
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const filtering = Boolean(debounced) || f.space !== "" || f.wait !== "any" || f.flag !== "all";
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
  const picked = rows.filter((r) => selected.has(r.id));
  const clear = () => setSelected(new Set());

  const columns: DataTableColumn<AnonPost>[] = [
    ...(deciding
      ? [
          {
            id: "select",
            headerClassName: "w-10",
            header: (
              <Checkbox
                aria-label="Select all posts on this page"
                checked={allOnPage}
                onChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r.id)))}
              />
            ),
            cell: (r: AnonPost) => <Checkbox aria-label={`Select ${ref(r)}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />,
          },
        ]
      : []),
    {
      id: "post",
      header: "The post",
      cell: (r) => (
        <Link href={`/community/moderation/anonymous/${r.id}`} className="group block max-w-[380px]">
          <span className="flex items-center gap-2 text-xs text-ink-subtle">
            {r.id} {r.flag && <AnonFlagTag flag={r.flag} />}
          </span>
          <span className="mt-1 block truncate text-[15px] text-ink group-hover:text-brand-500">{r.text}</span>
        </Link>
      ),
    },
    { id: "author", header: "Author", cell: () => <HiddenAuthor /> },
    { id: "space", header: "Space", cell: (r) => <span className="whitespace-nowrap">{r.space}</span> },
    deciding
      ? { id: "waiting", header: "Waiting", cell: (r) => <span className="whitespace-nowrap">{timeAgo(r.submittedAt, now)}</span> }
      : {
          id: "decided",
          header: f.scope === "approved" ? "Approved" : "Rejected",
          cell: (r) => (
            <span className="block whitespace-nowrap">
              {r.decidedAt ? timeAgo(r.decidedAt, now) : "—"}
              <span className="block text-xs text-ink-subtle">
                {f.scope === "rejected" && r.rejectReason ? `${REJECT_REASON_LABEL[r.rejectReason]} · ` : ""}by {mods.find(r.decidedById)?.short ?? "a moderator"}
              </span>
            </span>
          ),
        },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-[180px]",
      cell: (r) =>
        deciding ? (
          <span className="flex items-center justify-end gap-2">
            <Button size="sm" onClick={() => actions.start.approve([r])}>
              Approve
            </Button>
            <Link href={`/community/moderation/anonymous/${r.id}`} className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-medium text-ink hover:bg-surface-page">
              Review
            </Link>
          </span>
        ) : (
          <span className="flex justify-end">
            <Link href={`/community/moderation/anonymous/${r.id}`} className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-medium text-ink hover:bg-surface-page">
              Open
            </Link>
          </span>
        ),
    },
  ];

  const emptyQueue = f.scope === "waiting" && !filtering && data?.totalItems === 0;

  return (
    <div className="space-y-6">
      <AnonKpis />

      {emptyQueue ? (
        <Card className="flex flex-col items-center px-6 py-16 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-success-soft text-success">
            <CircleCheck className="size-8" aria-hidden />
          </span>
          <h2 className="mt-5 text-xl font-medium text-ink">Nothing waiting</h2>
          <p className="mt-2 max-w-[420px] text-sm text-ink-muted">Every anonymous post has been read and released. New ones land here as they are submitted, and the promise is six hours.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => patch({ scope: "approved" })}>
              See what you approved
            </Button>
            <Link href="/community/moderation" className="inline-flex h-10 items-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-700">
              Back to reports
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {selected.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2 bg-ink px-5 py-3 text-sm text-white">
              <span className="mr-2 font-medium">{selected.size} selected</span>
              <button type="button" onClick={() => actions.start.approve(picked, clear)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white/10 px-3 hover:bg-white/20">
                <CircleCheck className="size-4" aria-hidden /> Approve {selected.size === 1 ? "it" : `all ${selected.size}`}
              </button>
              <button type="button" onClick={() => actions.start.reject(picked, clear)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white/10 px-3 hover:bg-white/20">
                <Trash2 className="size-4" aria-hidden /> Reject {selected.size === 1 ? "it" : `all ${selected.size}`}
              </button>
              <span className="ml-auto hidden text-xs text-white/70 lg:inline">Bulk approve skips reading them. Only do it for a batch you have already read.</span>
              <button type="button" onClick={clear} className="ml-3 inline-flex items-center gap-1 font-medium text-white/90 hover:text-white">
                Clear <X className="size-4 sm:hidden" aria-hidden />
              </button>
            </div>
          ) : (
            <div className="px-5 pt-5">
              <FilterChips<AnonScope>
                ariaLabel="Which posts"
                value={f.scope}
                onChange={(scope) => patch({ scope })}
                options={[
                  { value: "waiting", label: "Waiting", count: data?.scopeCounts.waiting },
                  { value: "approved", label: "Approved", count: data?.scopeCounts.approved },
                  { value: "rejected", label: "Rejected", count: data?.scopeCounts.rejected },
                  { value: "flagged", label: "Flagged by the system", count: data?.scopeCounts.flagged },
                ]}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 p-5">
            <SearchInput
              aria-label="Search posts"
              placeholder="Search the text of a post"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setF((x) => ({ ...x, page: 1 }));
              }}
              wrapperClassName="w-full lg:w-auto lg:flex-1"
              className="h-11"
            />
            <OptionPicker
              label="Space"
              value={f.space}
              onChange={(space) => patch({ space })}
              trigger={f.space ? (spaces.find((s) => s.id === f.space)?.name ?? "Space") : "Space"}
              className="w-auto min-w-[100px]"
              menuClassName="w-[260px]"
              align="end"
              options={[
                { value: "", label: "Every space", count: data?.spaceCounts[""] },
                ...spaces.map((s, i) => ({ value: s.id, label: s.name, count: data?.spaceCounts[s.id], divider: i === 0 })),
              ]}
            />
            <OptionPicker
              label="Waiting"
              value={f.wait}
              onChange={(wait) => patch({ wait })}
              trigger={f.wait === "any" ? "Waiting" : WAIT_LABEL[f.wait]}
              className="w-auto min-w-[110px]"
              menuClassName="w-[220px]"
              align="end"
              options={(Object.keys(WAIT_LABEL) as AnonWait[]).map((w) => ({ value: w, label: WAIT_LABEL[w] }))}
            />
            <OptionPicker
              label="Flagged"
              value={f.flag}
              onChange={(flag) => patch({ flag })}
              trigger={f.flag === "all" ? "Flagged" : ANON_FLAG_LABEL[f.flag]}
              className="w-auto min-w-[110px]"
              menuClassName="w-[220px]"
              align="end"
              options={[
                { value: "all", label: "Flagged or not" },
                { value: "check", label: ANON_FLAG_LABEL.check, description: "Language the safety check watches for", divider: true },
                { value: "spam", label: ANON_FLAG_LABEL.spam, description: "Selling, links, repeats" },
              ]}
            />
          </div>

          <DataTable
            columns={columns}
            rows={rows}
            getRowId={(r) => r.id}
            isLoading={isPending}
            minWidth={980}
            emptyState={filtering ? "No posts match these filters." : f.scope === "flagged" ? "Nothing flagged right now." : `No ${f.scope} posts yet.`}
          />
          {data && data.totalItems > 0 && (
            <div className="p-5">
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
      )}

      <Card className="flex flex-wrap items-center gap-4 px-5 py-4">
        <Lock className="size-4 shrink-0 text-ink-muted" aria-hidden />
        <p className="min-w-0 flex-1 text-sm text-ink-muted">
          Anonymous posts wait here until a moderator releases them. You cannot see who wrote one, and approving does not reveal her. Unmasking is a separate, logged action and it is for risk to life only.
        </p>
        <Button variant="outline" onClick={() => setHowOpen(true)}>
          How this works
        </Button>
      </Card>

      <Dialog open={howOpen} onClose={() => setHowOpen(false)} label="How the anonymous queue works" placement="center" className="max-w-[520px]">
        <div className="relative p-6">
          <button type="button" onClick={() => setHowOpen(false)} aria-label="Close" className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5">
            <X className="size-4" aria-hidden />
          </button>
          <h2 className="font-heading text-xl font-medium">How the anonymous queue works</h2>
          <ol className="mt-4 space-y-4 text-sm text-ink-muted">
            {[
              ["She posts anonymously", "The post is stored with her identity kept apart. Nobody on this screen can see it."],
              ["It waits here", `A moderator reads it within ${PROMISE_HOURS} hours. The safety check marks anything worth a careful read, and likely spam.`],
              ["You approve or reject", "Approve publishes it with her name hidden. Reject keeps it out of the feed and tells her why. Neither counts as a strike."],
              ["If she seems at risk", "Send her the crisis resources. It reaches her privately and does not decide the post."],
              ["Unmasking is separate", "Only for immediate risk to life, with a written reason. Ifedayo is emailed and it stays in the audit log for good."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-500">{i + 1}</span>
                <span>
                  <span className="block font-medium text-ink">{t}</span>
                  {d}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex justify-end">
            <Button variant="dark" onClick={() => setHowOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Dialog>
      {actions.dialogs}
    </div>
  );
}
