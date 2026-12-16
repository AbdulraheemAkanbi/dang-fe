"use client";

import {
  ArrowDownUp,
  AtSign,
  Bell,
  BellRing,
  BookOpen,
  CalendarDays,
  LayoutGrid,
  LifeBuoy,
  ShieldAlert,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import type { InboxItem } from "@/features/account/types";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { formatRelativeLong } from "@/lib/format";
import { errorMessage } from "@/services/core/api-error";
import type { ActivityTab } from "@/services/inbox.service";
import { useToastStore } from "@/stores/toast-store";
import { useMarkNotificationsRead, useNotifications } from "../hooks/use-notifications";
import type { NotificationArea, NotificationSort } from "../types";
import { NotificationsHeader } from "./notifications-header";

/** Icon and colour per area (the item's `area`, else where its link points). */
const AREA: Record<NotificationArea, { label: string; icon: LucideIcon; tint: string }> = {
  members: { label: "Members", icon: UsersRound, tint: "bg-blue-600" },
  payments: { label: "Payments", icon: Wallet, tint: "bg-orange-400" },
  "learning-hub": { label: "Learning hub", icon: BookOpen, tint: "bg-emerald-500" },
  spaces: { label: "Spaces", icon: LayoutGrid, tint: "bg-pink-600" },
  events: { label: "Events", icon: CalendarDays, tint: "bg-violet-600" },
  moderation: { label: "Moderation", icon: ShieldAlert, tint: "bg-danger" },
  support: { label: "Support", icon: LifeBuoy, tint: "bg-sky-600" },
  general: { label: "Update", icon: Bell, tint: "bg-ink-muted" },
};

const AREA_CODE: Record<string, NotificationArea> = { MEMBERS: "members", PAYMENTS: "payments", LEARNING: "learning-hub", SPACES: "spaces", EVENTS: "events", MODERATION: "moderation", SUPPORT: "support" };

function areaOf(n: InboxItem): NotificationArea {
  if (n.area && AREA_CODE[n.area]) return AREA_CODE[n.area]!;
  const h = n.href;
  if (n.kind === "mention") return h.includes("/moderation") ? "moderation" : "general";
  if (h.startsWith("/members") || h.startsWith("/settings/admins")) return "members";
  if (h.startsWith("/payments")) return "payments";
  if (h.startsWith("/learning-hub")) return "learning-hub";
  if (h.startsWith("/community/moderation")) return "moderation";
  if (h.startsWith("/community") || h.startsWith("/spaces")) return "spaces";
  if (h.startsWith("/events")) return "events";
  if (h.startsWith("/communications/support")) return "support";
  return "general";
}

/** The design's tabs, served by the feed's activity tabs. Mentions, assignments and replies live in the avatar Inbox. */
const TABS: { value: ActivityTab; label: string }[] = [
  { value: "activity", label: "All" },
  { value: "members", label: "Members" },
  { value: "payments", label: "Payments" },
  { value: "learning", label: "Learning hub" },
  { value: "spaces", label: "Spaces" },
  { value: "events", label: "Events" },
];

const SORT_LABEL: Record<NotificationSort, string> = { newest: "Newest", oldest: "Oldest" };

const TIME_ZONE = "Africa/Lagos";
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(d);

function groupLabel(iso: string, now: Date): string {
  const key = dayKey(new Date(iso));
  if (key === dayKey(now)) return "Today";
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-US", { timeZone: TIME_ZONE, month: "short", day: "numeric", year: "numeric" });
}

function groupByDay(items: InboxItem[], now: Date): { label: string; items: InboxItem[] }[] {
  const groups: { label: string; items: InboxItem[] }[] = [];
  for (const n of items) {
    const label = groupLabel(n.at, now);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }
  return groups;
}

interface ItemProps {
  n: InboxItem;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  connector: boolean;
}

function KindIcon({ n }: { n: InboxItem }) {
  const { icon: Icon, tint } = AREA[areaOf(n)];
  return (
    <span className={cn("flex size-8 items-center justify-center rounded-full text-white", n.kind === "mention" ? "bg-brand-500" : tint)}>
      {n.kind === "mention" ? <AtSign className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
    </span>
  );
}

function NotificationRow({ n, selected, onToggle, onOpen, connector }: ItemProps) {
  return (
    <li className="relative flex items-start gap-4 px-4 py-3 sm:px-5">
      <Checkbox aria-label={`Select “${n.title}”`} checked={selected} onChange={onToggle} className="mt-2.5" />
      <span className="relative flex flex-col items-center">
        <KindIcon n={n} />
        {connector && <span aria-hidden className="absolute top-9 h-[calc(100%+12px)] w-px border-l border-dashed border-line" />}
      </span>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={cn("block text-sm", n.read ? "font-medium text-ink-muted" : "font-semibold text-ink")}>{n.title}</span>
        {n.detail && <span className="mt-0.5 block text-[13px] text-ink-muted">{n.detail}</span>}
      </button>
      <span className="flex shrink-0 items-center gap-2 pt-0.5 text-xs text-ink-muted">
        <time dateTime={n.at}>{formatRelativeLong(n.at)}</time>
        <span aria-label={n.read ? "Read" : "Unread"} className={cn("size-2 rounded-full", n.read ? "bg-transparent" : "bg-success-accent")} />
      </span>
    </li>
  );
}

function NotificationTile({ n, selected, onToggle, onOpen }: Omit<ItemProps, "connector">) {
  const label = AREA[areaOf(n)].label;
  return (
    <li className={cn("rounded-lg border p-4", n.read ? "border-line" : "border-brand-100 bg-brand-50/40")}>
      <div className="flex items-center gap-3">
        <Checkbox aria-label={`Select “${n.title}”`} checked={selected} onChange={onToggle} />
        <KindIcon n={n} />
        <span className="text-xs text-ink-subtle">{label}</span>
        {!n.read && <span aria-label="Unread" className="ml-auto size-2 rounded-full bg-success-accent" />}
      </div>
      <button type="button" onClick={onOpen} className="mt-3 block text-left">
        <span className="block text-sm font-semibold">{n.title}</span>
        {n.detail && <span className="mt-1 block text-[13px] text-ink-muted">{n.detail}</span>}
      </button>
      <time dateTime={n.at} className="mt-3 block text-xs text-ink-subtle">
        {formatRelativeLong(n.at)}
      </time>
    </li>
  );
}

export function NotificationsScreen() {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const [tab, setTab] = useState<ActivityTab>("activity");
  const [sort, setSort] = useState<NotificationSort>("newest");
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewMode>("list");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const debouncedSearch = useDebouncedValue(search);
  const { data, isPending, isError, error, refetch } = useNotifications({ tab, search: debouncedSearch, unreadOnly, page });
  const markRead = useMarkNotificationsRead();

  const groups = useMemo(() => {
    // The API sends newest first; "Oldest" reverses the page you're on.
    const items = sort === "newest" ? (data?.items ?? []) : [...(data?.items ?? [])].reverse();
    return groupByDay(items, new Date(data?.now ?? 0));
  }, [data, sort]);

  const reset = () => {
    setPage(1);
    setSelected(new Set());
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const open = (n: InboxItem) => {
    if (!n.read)
      markRead.mutate([n.id], { onError: (e) => toast({ tone: "error", title: "Couldn’t mark it as read", description: errorMessage(e) }) });
    if (n.href && n.href !== "/") router.push(n.href);
  };

  const markSelected = () =>
    markRead.mutate([...selected], {
      onSuccess: (r) => {
        setSelected(new Set());
        toast(
          r.failed
            ? { tone: "warning", title: `${r.marked} marked as read`, description: `${r.failed} couldn’t be updated. Try them again.` }
            : { tone: "success", title: r.marked === 1 ? "Marked as read" : `${r.marked} marked as read` }
        );
      },
      onError: (e) => toast({ tone: "error", title: "Couldn’t mark them as read", description: errorMessage(e) }),
    });

  return (
    <div className="space-y-5">
      <NotificationsHeader tab={tab} />

      <div role="tablist" aria-label="Notification type" className="flex w-full max-w-[1152px] flex-wrap gap-[22px]">
        {TABS.map((t) => {
          const active = tab === t.value;
          const count = data?.tabUnread[t.value] ?? 0;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(t.value);
                reset();
              }}
              className={cn(
                "flex h-10 min-w-[140px] flex-1 items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
                active ? "border-brand-100 bg-brand-50 font-medium text-ink" : "border-line bg-white text-ink hover:bg-surface-page"
              )}
            >
              <BellRing className="size-4 shrink-0" aria-hidden />
              {t.label}
              {count > 0 && (
                <span
                  aria-label={`${count} unread`}
                  className={cn("ml-auto rounded-md px-1.5 text-[11px] font-semibold leading-5", t.value === "activity" ? "bg-danger text-white" : "bg-brand-50 text-brand-500")}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          aria-label="Search notifications"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            reset();
          }}
          wrapperClassName="min-w-[220px] flex-1"
        />
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink">
          <Checkbox
            checked={unreadOnly}
            onChange={(e) => {
              setUnreadOnly(e.target.checked);
              reset();
            }}
          />
          Unread only
        </label>
        <ViewToggle value={view} onChange={setView} />
        <DropdownMenu
          label="Sort notifications"
          triggerClassName="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink hover:bg-surface-page"
          trigger={
            <>
              <ArrowDownUp className="size-4" aria-hidden /> Sort By : {SORT_LABEL[sort]}
            </>
          }
          items={(Object.keys(SORT_LABEL) as NotificationSort[]).map((s) => ({ id: s, label: SORT_LABEL[s], onSelect: () => setSort(s) }))}
        />
      </div>

      {selected.size > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-brand-100 bg-brand-50 px-4 py-2 text-sm">
          <span>{selected.size} selected</span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button size="sm" loading={markRead.isPending} onClick={markSelected}>
              Mark as read
            </Button>
          </div>
        </div>
      )}

      <Card className="py-3">
        {isError ? (
          <div role="alert" className="px-5 py-12 text-center text-sm text-danger">
            Couldn&apos;t load notifications. {errorMessage(error)}{" "}
            <button type="button" onClick={() => refetch()} className="font-medium underline">
              Retry
            </button>
          </div>
        ) : isPending ? (
          <div className="space-y-4 px-5 py-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <p className="px-5 py-16 text-center text-sm text-ink-subtle">
            {debouncedSearch ? "No notifications match your search." : unreadOnly ? "Nothing unread here." : "You're all caught up."}
          </p>
        ) : (
          groups.map((group, gi) => (
            <Fragment key={group.label}>
              <h2 className={cn("mx-4 inline-block rounded-md bg-surface-page px-2.5 py-1 text-xs text-ink sm:mx-5", gi > 0 && "mt-5")}>{group.label}</h2>
              {view === "list" ? (
                <ul>
                  {group.items.map((n, i) => (
                    <NotificationRow
                      key={n.id}
                      n={n}
                      selected={selected.has(n.id)}
                      onToggle={() => toggle(n.id)}
                      onOpen={() => open(n)}
                      connector={i < group.items.length - 1}
                    />
                  ))}
                </ul>
              ) : (
                <ul className="grid gap-4 px-4 py-3 sm:grid-cols-2 sm:px-5 xl:grid-cols-3">
                  {group.items.map((n) => (
                    <NotificationTile key={n.id} n={n} selected={selected.has(n.id)} onToggle={() => toggle(n.id)} onOpen={() => open(n)} />
                  ))}
                </ul>
              )}
            </Fragment>
          ))
        )}
      </Card>

      {data && data.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
          <span>
            {data.total.toLocaleString()} {data.total === 1 ? "item" : "items"} • items older than 90 days are cleared
          </span>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onPageChange={(p) => {
              setPage(p);
              setSelected(new Set());
            }}
          />
        </div>
      )}
    </div>
  );
}
