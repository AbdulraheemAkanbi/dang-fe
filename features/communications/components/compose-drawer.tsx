"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarDays, Check, ChevronDown, Clock, Globe, ImageIcon, Link2, Megaphone, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { OptionPicker } from "@/components/ui/option-picker";
import { DecisionDialog } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { zonedTimeToIso } from "@/lib/timezone";
import { DEFAULT_COURSE_FILTERS } from "@/features/learning-hub/schemas/course-filters.schema";
import { errorMessage } from "@/services/core/api-error";
import { eventsService } from "@/services/events.service";
import { learningService } from "@/services/learning.service";
import { spacesService } from "@/services/spaces.service";
import { useToastStore } from "@/stores/toast-store";
import { CHANNEL_LABEL, TIER_LABEL } from "../data/mock";
import { useAnnouncement, useAudienceReach, useDuplicateAnnouncement, useSaveAnnouncement, useUnschedule } from "../hooks/use-communications";
import type { Announcement, AnnouncementImage, AnnouncementInput, Audience, Channel, OpenTarget, ScheduleZone, Tier } from "../types";
import { CATEGORY_ICON, CHANNEL_ICON, dateTime, shortWhen, useCommsUi } from "./shared";

/** Push shows about two lines; in-app gets the whole message. */
const PUSH_FITS = 140;
const TITLE_MAX = 140;
const MESSAGE_MAX = 1000;
const IMAGE_MAX = 2 * 1024 * 1024;
const IMAGE_MIN_WIDTH = 1200;
/** Read the clock in event handlers only. */
const nowMs = () => Date.now();
const TZ = "Africa/Lagos";
const TIERS: Tier[] = ["baby", "boss", "leader", "inner_circle"];
const CHANNEL_HINT: Record<Channel, string> = { push: "Sent to the phone", in_app: "Sits under the bell" };

/** Spaces for the audience picker (`GET /spaces`). */
function useSpaceOptions() {
  return useQuery({ queryKey: ["communications", "space-options"], queryFn: () => spacesService.getSpaces(), staleTime: 5 * 60_000 });
}

function audienceLabel(a: Audience, spaces?: { id: string; name: string }[]): string {
  if (a.kind === "all") return "All members";
  if (a.kind === "tiers") return a.tiers.map((t) => TIER_LABEL[t]).join(", ") || "No tier picked";
  return a.spaceName ?? spaces?.find((s) => s.id === a.spaceId)?.name ?? "A space";
}

/** Where a tap can land: spaces, upcoming events and published courses, as `dang://` links. */
function useOpenTargets(enabled: boolean): OpenTarget[] {
  const spaces = useSpaceOptions();
  const events = useQuery({ queryKey: ["communications", "event-targets"], queryFn: () => eventsService.list({ bucket: "upcoming", search: "", sort: "oldest", page: 1, pageSize: 50 }), enabled, staleTime: 5 * 60_000 });
  const courses = useQuery({ queryKey: ["communications", "course-targets"], queryFn: () => learningService.listCourses({ ...DEFAULT_COURSE_FILTERS, status: "published", pageSize: 50 }), enabled, staleTime: 5 * 60_000 });
  return useMemo(
    () => [
      ...(spaces.data ?? []).map((s) => ({ id: `space:${s.id}`, group: "Spaces" as const, label: s.name, detail: s.isPrivate ? "Private space" : (s.category ?? "Space"), link: `dang://spaces/${s.id}` })),
      ...(events.data?.items ?? []).map((e) => ({ id: `event:${e.id}`, group: "Events" as const, label: e.title, detail: new Date(e.startsAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }) + " WAT", link: `dang://events/${e.id}` })),
      ...(courses.data?.items ?? []).map((c) => ({ id: `course:${c.id}`, group: "Courses" as const, label: c.title, detail: c.category?.name || "Course", link: `dang://courses/${c.id}` })),
    ],
    [spaces.data, events.data, courses.data]
  );
}

const ZONES: ReadonlyArray<{ zone: string; city: string }> = [
  { zone: "Africa/Lagos", city: "Lagos" },
  { zone: "Africa/Accra", city: "Accra" },
  { zone: "Africa/Nairobi", city: "Nairobi" },
  { zone: "Africa/Johannesburg", city: "Johannesburg" },
  { zone: "Europe/London", city: "London" },
  { zone: "Asia/Dubai", city: "Dubai" },
  { zone: "America/New_York", city: "New York" },
  { zone: "America/Toronto", city: "Toronto" },
  { zone: "America/Chicago", city: "Houston" },
];
const zoneAbbr = (zone: string, at: Date) => {
  const short = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "";
  const offset = new Intl.DateTimeFormat("en-GB", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "";
  if (zone === "Africa/Lagos") return "WAT (GMT+1)";
  return short.startsWith("GMT") ? offset : `${short} (${offset})`;
};
const clock12 = (t: string) => {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

function readImage(file: File): Promise<AnnouncementImage> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("Couldn’t read that file."));
    r.onload = () => {
      const url = String(r.result);
      const img = new Image();
      img.onload = () => resolve({ url, name: file.name, width: img.naturalWidth, height: img.naturalHeight, size: file.size });
      img.onerror = () => reject(new Error("That file isn’t an image we can open."));
      img.src = url;
    };
    r.readAsDataURL(file);
  });
}

function ImageField({ value, onChange }: { value?: AnnouncementImage; onChange: (v: AnnouncementImage | undefined) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g)$/.test(file.type)) return setError("Use a JPG or PNG.");
    if (file.size > IMAGE_MAX) return setError(`That one is ${kb(file.size)}. Keep it under 2 MB.`);
    try {
      onChange(await readImage(file));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t read that file.");
    }
  };
  const small = value && value.width < IMAGE_MIN_WIDTH;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <p className="text-[13px] font-medium text-ink">Image</p>
        <span className="text-xs text-ink-subtle">Optional</span>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {value ? (
        <div className="overflow-hidden rounded-lg border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value.url} alt="" className="aspect-[1200/628] w-full bg-brand-50 object-cover" />
          <div className="flex items-center gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">{value.name}</p>
              <p className="text-xs text-ink-subtle">
                {value.width} × {value.height} · {kb(value.size)}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => ref.current?.click()}>
              Replace
            </Button>
            {/* The API can replace an image but not remove one, so only a new pick can be taken off. */}
            {!/^https?:/.test(value.url) && (
              <button type="button" aria-label="Remove image" onClick={() => onChange(undefined)} className="flex size-8 items-center justify-center rounded-md bg-danger-soft text-danger hover:bg-danger/15">
                <Trash2 className="size-4" aria-hidden />
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void pick(e.dataTransfer.files[0]);
          }}
          className={cn(
            "flex h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-lg border bg-white text-center transition-colors",
            over ? "border-brand-500 bg-brand-50/40" : "border-brand-200 hover:border-brand-400",
            error && "border-danger"
          )}
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-brand-50 text-brand-500">
            <ImageIcon className="size-4" aria-hidden />
          </span>
          <span className="text-[13px] font-medium text-ink">
            Drop an image, or <span className="text-brand-500 underline-offset-2 hover:underline">browse</span>
          </span>
          <span className="text-[11px] text-ink-subtle">JPG or PNG, 1200 × 628 or wider. Under 2 MB.</span>
        </button>
      )}
      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : small ? (
        <p className="mt-1 text-xs text-[#b7791f]">It’s {value.width}px wide, so it may look soft on large screens. 1200px or wider is best.</p>
      ) : (
        <p className="mt-1 text-xs text-ink-subtle">Shown in the in-app announcement and as the large image on an Android push. iOS crops it to a thumbnail.</p>
      )}
    </div>
  );
}
const GROUP_ICON: Record<OpenTarget["group"], keyof typeof CATEGORY_ICON> = { Spaces: "users", Events: "calendar", Courses: "book", Link: "message" };

/** Click-outside popover anchored under its trigger. */
function Popover({ trigger, open, onOpenChange, children, className }: { trigger: ReactNode; open: boolean; onOpenChange: (v: boolean) => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onOpenChange(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);
  return (
    <div ref={ref} className="relative">
      {trigger}
      {open && <div className={cn("absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-line bg-white shadow-lg", className)}>{children}</div>}
    </div>
  );
}

const field = "flex h-11 w-full items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-left text-sm text-ink hover:bg-surface-page";

function TierCount({ tier }: { tier: Tier }) {
  const { data } = useAudienceReach({ kind: "tiers", tiers: [tier] });
  return <span className="text-xs text-ink-subtle">{data ? `${data.total.toLocaleString("en-NG")} members` : "…"}</span>;
}

function AudiencePicker({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Audience>(value);
  const spaces = useSpaceOptions().data ?? [];
  const [tiers, setTiers] = useState<Tier[]>(value.kind === "tiers" ? value.tiers : ["baby", "boss"]);
  const [space, setSpace] = useState(value.kind === "space" ? value.spaceId : "");
  const spaceId = space || spaces[0]?.id || "";
  const current: Audience = draft.kind === "tiers" ? { kind: "tiers", tiers } : draft.kind === "space" ? { kind: "space", spaceId, spaceName: spaces.find((s) => s.id === spaceId)?.name } : { kind: "all" };
  const valueReach = useAudienceReach(value);
  const currentReach = useAudienceReach(current, open);
  const radio = (kind: Audience["kind"], title: string, hint: string, body?: ReactNode) => (
    <div className={cn("rounded-lg px-3 py-2.5", draft.kind === kind && "bg-surface-page")}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="radio" name="audience" className="mt-1 size-4 accent-brand-500" checked={draft.kind === kind} onChange={() => setDraft(kind === "tiers" ? { kind, tiers } : kind === "space" ? { kind, spaceId } : { kind })} />
        <span>
          <span className="block text-sm font-medium text-ink">{title}</span>
          <span className="block text-xs text-ink-subtle">{hint}</span>
        </span>
      </label>
      {draft.kind === kind && body}
    </div>
  );
  const reachText = (r: typeof valueReach) => (r.isError ? "" : r.data ? `${r.data.total.toLocaleString("en-NG")} people` : "…");
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setDraft(value);
      }}
      trigger={
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) setDraft(value);
            setOpen(!open);
          }}
          className={field}
        >
          <span className="min-w-0 flex-1 truncate">
            {audienceLabel(value, spaces)} <span className="ml-1 text-xs text-ink-subtle">{reachText(valueReach)}</span>
          </span>
          <ChevronDown className="size-4 text-ink-muted" aria-hidden />
        </button>
      }
    >
      <div role="dialog" aria-label="Who gets it" className="p-2">
        {radio("all", "All members", "Everyone with an active membership")}
        {radio(
          "tiers",
          "By membership tier",
          "Pick one or more tiers",
          <div className="ml-7 mt-2 space-y-2">
            {TIERS.map((t) => (
              <label key={t} className="flex items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-brand-500"
                  checked={tiers.includes(t)}
                  onChange={() => setTiers((xs) => (xs.includes(t) ? xs.filter((x) => x !== t) : [...xs, t]))}
                />
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{TIER_LABEL[t]}</span>
                <TierCount tier={t} />
              </label>
            ))}
          </div>
        )}
        {radio(
          "space",
          "A specific space",
          "Only members of one space",
          <select aria-label="Space" value={spaceId} onChange={(e) => setSpace(e.target.value)} className="ml-7 mt-2 h-9 w-[calc(100%-1.75rem)] rounded-lg border border-line bg-white px-2 text-sm">
            {spaces.length === 0 && <option value="">Loading spaces…</option>}
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.isPrivate ? " · private" : ""}
              </option>
            ))}
          </select>
        )}
        <div className="mt-2 flex items-center justify-between gap-3 border-t border-line px-3 pb-1 pt-3">
          <div>
            <p className="text-sm font-medium">{currentReach.data ? `${currentReach.data.total.toLocaleString("en-NG")} members selected` : currentReach.isError ? "Couldn’t count members" : "Counting…"}</p>
            <p className="text-xs text-ink-subtle">
              {audienceLabel(current, spaces).replace(", ", " and ")}
              {currentReach.data && currentReach.data.zones.length > 1 && ` · ${currentReach.data.zones.length} time zones`}
            </p>
          </div>
          <Button
            size="sm"
            disabled={(current.kind === "tiers" && current.tiers.length === 0) || (current.kind === "space" && !current.spaceId) || currentReach.data?.total === 0}
            onClick={() => {
              onChange(current);
              setOpen(false);
            }}
          >
            Apply
          </Button>
        </div>
      </div>
    </Popover>
  );
}

/** `value` is the deep link ("link" + url); picking a target sends its `dang://` link. */
function OpensPicker({ value, url, onChange }: { value: string | null; url?: string; onChange: (id: string | null, url?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [link, setLink] = useState(url && !url.startsWith("dang://") ? url : "");
  const targets = useOpenTargets(open || Boolean(url));
  const selected = targets.find((t) => t.link === url);
  const shown = targets.filter((t) => !q || `${t.label} ${t.detail}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map((t) => t.group))];
  const linkOk = /^(https?:\/\/\S+\.\S+|dang:\/\/\S+)/.test(link.trim()) && link.trim().length <= 500;
  const SelIcon = selected ? CATEGORY_ICON[GROUP_ICON[selected.group]] : Link2;
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      className="max-h-[420px] overflow-hidden"
      trigger={
        <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} className={field}>
          {(selected || value === "link") && <SelIcon className="size-4 text-brand-500" aria-hidden />}
          <span className={cn("min-w-0 flex-1 truncate", !selected && value !== "link" && "text-ink-subtle")}>
            {selected ? `${selected.group} · ${selected.label}` : value === "link" ? url : "The home screen"}
          </span>
          {value && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") onChange(null);
              }}
              className="rounded p-0.5 text-ink-subtle hover:text-ink"
            >
              <X className="size-3.5" aria-hidden />
            </span>
          )}
          <ChevronDown className="size-4 text-ink-muted" aria-hidden />
        </button>
      }
    >
      <div className="flex max-h-[420px] flex-col">
        <div className="border-b border-line p-2">
          <label className="flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm">
            <Search className="size-4 text-ink-subtle" aria-hidden />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search spaces, events and courses" aria-label="Search destinations" className="min-w-0 flex-1 outline-none" />
          </label>
        </div>
        <div role="listbox" aria-label="Where it opens" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {groups.map((g) => (
            <div key={g}>
              <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">{g}</p>
              {shown
                .filter((t) => t.group === g)
                .map((t) => {
                  const Icon = CATEGORY_ICON[GROUP_ICON[t.group]];
                  return (
                    <div
                      key={t.id}
                      role="option"
                      aria-selected={t.link === url}
                      tabIndex={0}
                      onClick={() => {
                        onChange("link", t.link);
                        setOpen(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          onChange("link", t.link);
                          setOpen(false);
                        }
                      }}
                      className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-page", t.link === url && "bg-brand-50")}
                    >
                      <span className="flex size-7 items-center justify-center rounded-md bg-brand-50 text-brand-500">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-ink">{t.label}</span>
                        <span className="block text-xs text-ink-subtle">{t.detail}</span>
                      </span>
                      {t.link === url && <Check className="size-4 text-brand-500" aria-hidden />}
                    </div>
                  );
                })}
            </div>
          ))}
          {groups.length === 0 && <p className="px-3 py-4 text-sm text-ink-subtle">{targets.length === 0 ? "Loading…" : "Nothing matches. Paste a link instead."}</p>}
        </div>
        <div className="flex gap-2 border-t border-line p-2">
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line px-3 text-sm">
            <Link2 className="size-4 text-ink-subtle" aria-hidden />
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a link (https:// or dang://)" aria-label="Paste a link" className="min-w-0 flex-1 outline-none" />
          </label>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            disabled={!linkOk}
            onClick={() => {
              onChange("link", link.trim());
              setOpen(false);
            }}
          >
            Use link
          </Button>
        </div>
      </div>
    </Popover>
  );
}

function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
      {children}
    </label>
  );
}

/** Date and time of `iso` as the wall clock in `zone`. */
const zonedParts = (iso: string, zone: string) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-CA", { timeZone: zone });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: zone });
  return { date, time };
};

function Body({ existing, onClose }: { existing: Announcement | null; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const save = useSaveAnnouncement();
  const unschedule = useUnschedule();
  const duplicate = useDuplicateAnnouncement();
  const setCompose = useCommsUi((s) => s.setCompose);
  const readOnly = existing?.status === "sent" || existing?.status === "sending";
  const spaces = useSpaceOptions().data;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [message, setMessage] = useState(existing?.message ?? "");
  const [channels, setChannels] = useState<Channel[]>(existing?.channels.length ? existing.channels : ["push", "in_app"]);
  const [audience, setAudience] = useState<Audience>(existing?.audience ?? { kind: "all" });
  const [opens, setOpens] = useState<{ id: string | null; url?: string }>({ id: existing?.opensId ?? null, url: existing?.opensUrl });
  const [delivery, setDelivery] = useState<"now" | "schedule">(existing?.status === "scheduled" ? "schedule" : "now");
  const savedZone = existing?.timezone && existing.timezone !== "local" ? existing.timezone : TZ;
  const initial =
    existing?.status === "scheduled" && existing.timezone === "local" && existing.localDate
      ? { date: existing.localDate, time: existing.localTime?.slice(0, 5) ?? "18:00" }
      : existing?.status === "scheduled" && existing.at
        ? zonedParts(existing.at, savedZone)
        : null;
  const [date, setDate] = useState(initial?.date ?? "");
  const [time, setTime] = useState(initial?.time ?? "18:00");
  const [zone, setZone] = useState<ScheduleZone>(existing?.timezone ?? TZ);
  const [image, setImage] = useState<AnnouncementImage | undefined>(existing?.image);
  /** Time of the last attempt to send/schedule; also the "now" for the future-time check. */
  const [tried, setTried] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);

  let when: string | null = null;
  try {
    // "local" goes out at this wall time in each member's zone; it is stored against Lagos.
    when = date && time ? zonedTimeToIso(date, time, zone === "local" ? TZ : zone) : null;
  } catch {
    when = null;
  }
  const problems = {
    title: title.trim().length < 3 ? "Add a title (at least 3 characters)" : "",
    message: message.trim().length < 3 ? "Write the message (at least 3 characters)" : message.length > MESSAGE_MAX ? `Keep it under ${MESSAGE_MAX.toLocaleString("en-NG")} characters` : "",
    channels: channels.length ? "" : "Pick at least one channel",
    when: delivery === "schedule" && (!when || (tried !== null && new Date(when).getTime() <= tried + 60_000)) ? "Pick a date and time in the future" : "",
  };
  const ok = !Object.values(problems).some(Boolean);
  const reach = useAudienceReach(audience);
  const size = reach.data?.total;
  const opensLabel = opens.id === "link" ? opens.url : undefined;
  const input = (w: AnnouncementInput["when"]): AnnouncementInput => ({
    title,
    message,
    channels,
    audience,
    opensId: opens.id,
    opensUrl: opens.url,
    image,
    timezone: delivery === "schedule" ? zone : undefined,
    localDate: zone === "local" ? date : undefined,
    localTime: zone === "local" ? time : undefined,
    when: w,
  });

  const submit = (w: AnnouncementInput["when"]) =>
    save.mutate(
      { id: existing?.id ?? null, input: input(w), current: existing ?? undefined },
      {
        onSuccess: (a) => {
          setConfirming(false);
          onClose();
          if (w === null) toast({ tone: "success", title: "Saved as draft", description: a.title || "Untitled announcement" });
          else if (w === "now") toast({ tone: "success", icon: Megaphone, title: "Announcement sent", description: (a.reached ?? size) !== undefined ? `Going out to ${(a.reached ?? size ?? 0).toLocaleString("en-NG")} members` : "Going out now" });
          else
            toast({
              tone: "warning",
              icon: Clock,
              title: "Announcement scheduled",
              description:
                zone === TZ
                  ? `Goes out ${shortWhen(w)}`
                  : zone === "local"
                    ? `Goes out ${new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} at ${clock12(time)} in each member’s time`
                    : `Goes out ${new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} at ${clock12(time)} ${ZONES.find((z) => z.zone === zone)?.city ?? ""} time (${shortWhen(w).split(" at ")[1]} in Lagos)`,
              action: {
                label: "Undo",
                onClick: () =>
                  void unschedule
                    .mutateAsync(a.id)
                    .then(() => toast({ tone: "info", title: "Moved back to drafts", description: a.title }))
                    .catch((e) => toast({ tone: "error", title: "Couldn’t undo", description: errorMessage(e) })),
              },
            });
        },
        onError: (e) => {
          setConfirming(false);
          toast({
            tone: "error",
            title: w === "now" ? "Could not send" : w ? "Couldn’t schedule" : "Couldn’t save",
            description: errorMessage(e),
            action: { label: "Retry", onClick: () => submit(w) },
          });
        },
      }
    );

  const primary = () => {
    const now = nowMs();
    setTried(now);
    // "Each member's local time" can be earlier than now in Lagos and still be ahead elsewhere.
    const past = delivery === "schedule" && (!when || (zone !== "local" && new Date(when).getTime() <= now + 60_000));
    if (!ok || past) return;
    if (delivery === "now") setConfirming(true);
    else if (when) submit(when);
  };

  const err = (k: keyof typeof problems) => tried !== null && problems[k] && <p className="mt-1 text-xs text-danger">{problems[k]}</p>;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 className="text-lg font-medium">{readOnly ? "Sent announcement" : existing ? "Edit announcement" : "New announcement"}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </header>

      <fieldset disabled={readOnly} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {readOnly && existing && (
          <div className="space-y-2">
            <p className={cn("rounded-lg px-4 py-3 text-sm", existing.status === "sending" ? "bg-blue-50 text-blue-600" : "bg-success-soft text-success")}>
              {existing.status === "sending" ? "Sending now" : existing.at ? `Sent ${dateTime(existing.at)}` : "Sent"}
              {existing.reached !== undefined && ` to ${existing.reached.toLocaleString("en-NG")} members`}
              {existing.reached ? ` · ${Math.round(((existing.opened ?? 0) / existing.reached) * 100)}% opened` : ""}
            </p>
            {Boolean(existing.failed) && <p className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">{existing.failed} sends failed. Use Retry in the list to send them again.</p>}
            {existing.batches && existing.batches.length > 1 && (
              <ul className="rounded-lg border border-line px-4 py-2 text-xs text-ink-muted">
                {existing.batches.map((b, i) => (
                  <li key={i} className="flex justify-between gap-3 py-1">
                    <span>{b.zone}</span>
                    <span>
                      {b.members.toLocaleString("en-NG")} members · {b.at ? dateTime(b.at) : ""} {b.status && `· ${b.status}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {existing?.status === "failed" && <p className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">This one failed to send. Fix it and send again, or use Retry in the list.</p>}
        <div>
          <Label htmlFor="ann-title">Title</Label>
          <input id="ann-title" value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} aria-invalid={Boolean(tried !== null && problems.title) || undefined} className={cn(field, "cursor-text hover:bg-white", tried !== null && problems.title && "border-danger")} />
          {err("title") || <p className="mt-1 text-xs text-ink-subtle">This is the headline members see on their lock screen.</p>}
        </div>
        <div>
          <Label htmlFor="ann-message">Message</Label>
          <textarea
            id="ann-message"
            rows={5}
            value={message}
            maxLength={MESSAGE_MAX}
            onChange={(e) => setMessage(e.target.value)}
            aria-invalid={Boolean(tried !== null && problems.message) || undefined}
            className={cn("w-full resize-y rounded-lg border border-line px-3.5 py-3 text-sm outline-none focus:border-brand-500", tried !== null && problems.message && "border-danger")}
          />
          {err("message")}
          <div className="mt-1 flex justify-between gap-4 text-xs text-ink-subtle">
            <span className={cn(channels.includes("push") && message.length > PUSH_FITS && "text-[#b7791f]")}>
              {channels.includes("push") && message.length > PUSH_FITS
                ? "The push shows the first two lines. In-app gets the whole message."
                : "The push shows the first two lines; in-app gets it all."}
            </span>
            <span className="shrink-0 tabular-nums">
              {message.length.toLocaleString("en-NG")} / {MESSAGE_MAX.toLocaleString("en-NG")}
            </span>
          </div>
        </div>
        {readOnly ? (
          image && (
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink">Image</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt="" className="aspect-[1200/628] w-full rounded-lg border border-line object-cover" />
            </div>
          )
        ) : (
          <ImageField value={image} onChange={setImage} />
        )}
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Channels</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["push", "in_app"] as Channel[]).map((c) => {
              const on = channels.includes(c);
              const disabled = false;
              const Icon = CHANNEL_ICON[c];
              return (
                <label
                  key={c}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2.5",
                    on ? "border-brand-500 bg-brand-50/40 ring-1 ring-brand-500" : "border-line",
                    disabled && "cursor-not-allowed opacity-50"
                  )}
                >
                  <Icon className="mt-0.5 size-4 text-ink-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{CHANNEL_LABEL[c]}</span>
                    <span className="block text-xs text-ink-subtle">{CHANNEL_HINT[c]}</span>
                  </span>
                  <input type="checkbox" className="mt-0.5 size-4 accent-brand-500" disabled={disabled} checked={on} onChange={() => setChannels((xs) => (on ? xs.filter((x) => x !== c) : [...xs, c]))} />
                </label>
              );
            })}
          </div>
          {err("channels")}
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Audience</p>
          {readOnly ? <p className={field}>{audienceLabel(audience, spaces)}</p> : <AudiencePicker value={audience} onChange={setAudience} />}
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Opens</p>
          {readOnly ? <p className={field}>{opensLabel ?? "The home screen"}</p> : <OpensPicker value={opens.id} url={opens.url} onChange={(id, url) => setOpens({ id, url })} />}
          <p className="mt-1 text-xs text-ink-subtle">Where the member lands when they tap. Leave empty to open the home screen.</p>
        </div>
        {!readOnly && (
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink">Delivery</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["now", "Send now", "Goes out immediately"],
                  ["schedule", "Schedule", "Pick a date and time"],
                ] as const
              ).map(([v, t, h]) => (
                <label key={v} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3", delivery === v ? "border-brand-500 bg-brand-50/40 ring-1 ring-brand-500" : "border-line")}>
                  <input type="radio" name="delivery" className="mt-1 size-4 accent-brand-500" checked={delivery === v} onChange={() => setDelivery(v)} />
                  <span>
                    <span className="block text-sm font-medium text-ink">{t}</span>
                    <span className="block text-xs text-ink-subtle">{h}</span>
                  </span>
                </label>
              ))}
            </div>
            {delivery === "schedule" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className={field}>
                  <CalendarDays className="size-4 text-ink-muted" aria-hidden />
                  <input aria-label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" />
                </label>
                <label className={field}>
                  <Clock className="size-4 text-ink-muted" aria-hidden />
                  <input aria-label="Time" type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" />
                </label>
                <div className="sm:col-span-2">
                  <OptionPicker
                    label="Time zone"
                    value={zone}
                    onChange={setZone}
                    className="h-11"
                    leadingIcon={<Globe className="size-4 text-ink-muted" aria-hidden />}
                    searchPlaceholder="Search cities"
                    trigger={
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                        <span className="truncate">{zone === "local" ? "Each member’s local time" : `${ZONES.find((z) => z.zone === zone)?.city ?? zone} · ${zoneAbbr(zone, when ? new Date(when) : new Date(0))}`}</span>
                        <span className="shrink-0 text-xs text-ink-subtle">
                          {zone === "local" ? `${clock12(time)} wherever they are` : `${clock12(time)} there`}
                          {zone !== "local" && zone !== TZ && when && ` · ${new Date(when).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ })} in Lagos`}
                        </span>
                      </span>
                    }
                    options={[
                      ...ZONES.map((z) => ({ value: z.zone, label: z.city, description: zoneAbbr(z.zone, when ? new Date(when) : new Date(0)) })),
                      { value: "local", label: "Each member’s local time", description: `${clock12(time)} wherever each member is`, divider: true },
                    ]}
                  />
                  <p className="mt-1 text-xs text-ink-subtle">
                    A third of members are outside Nigeria. Pick a zone, or send at {clock12(time)} in each member’s own{reach.data && reach.data.zones.length > 1 ? ` (${reach.data.zones.length} zones in this audience)` : ""}.
                  </p>
                </div>
              </div>
            )}
            {err("when")}
          </div>
        )}
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Preview</p>
          <div className="flex gap-3 rounded-2xl bg-[#1b1b22] p-4 text-white">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-sm font-semibold">D</span>
            <div className="min-w-0 flex-1">
              <p className="flex justify-between text-[11px] uppercase tracking-wide text-white/60">
                DANG <span className="normal-case">now</span>
              </p>
              <p className="mt-0.5 truncate text-sm font-medium">{title || "Your title"}</p>
              <p className="line-clamp-2 text-xs text-white/75">{message || "Your message"}</p>
            </div>
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image.url} alt="" className="size-10 shrink-0 rounded-md object-cover" />
            )}
          </div>
        </div>
      </fieldset>

      <footer className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
        <Button variant="outline" size="lg" onClick={onClose}>
          {readOnly ? "Close" : "Cancel"}
        </Button>
        {readOnly ? (
          <Button
            variant="dark"
            size="lg"
            loading={duplicate.isPending}
            onClick={() =>
              existing &&
              duplicate.mutate(existing.id, {
                onSuccess: (copy) => {
                  toast({ tone: "success", title: "Duplicated", description: "Saved as a draft you can edit" });
                  setCompose(copy.id);
                },
                onError: (e) => toast({ tone: "error", title: "Couldn’t duplicate it", description: errorMessage(e) }),
              })
            }
          >
            Duplicate as draft
          </Button>
        ) : (
          <div className="flex gap-3">
            <Button variant="outline" size="lg" disabled={save.isPending} onClick={() => submit(null)}>
              Save as draft
            </Button>
            <Button size="lg" loading={save.isPending && !confirming} onClick={primary}>
              {delivery === "now" ? "Send now" : existing?.status === "scheduled" ? "Update schedule" : "Schedule announcement"}
            </Button>
          </div>
        )}
      </footer>

      <DecisionDialog
        open={confirming}
        icon={<Bell className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title="Send this announcement now?"
        description={`${title} goes out immediately. Members cannot unsend it.`}
        confirmLabel="Send now"
        confirmVariant="primary"
        loading={save.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => submit("now")}
      >
        <dl className="space-y-2 rounded-lg bg-surface-page p-4 text-sm">
          {[
            ["Channels", channels.map((c) => CHANNEL_LABEL[c]).join(", ")],
            ["Audience", `${audienceLabel(audience, spaces)}${size !== undefined ? ` · ${size.toLocaleString("en-NG")}` : ""}`],
            ["Opens", opensLabel ?? "Home screen"],
            ["Image", image ? image.name : "None"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="truncate text-right font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </DecisionDialog>
    </div>
  );
}

export function ComposeDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const editing = id !== null && id !== "new";
  const { data, isPending } = useAnnouncement(editing ? id : null);
  return (
    <Dialog open={id !== null} onClose={onClose} label="Announcement" placement="right" className="max-w-[640px]">
      {id === "new" && <Body key="new" existing={null} onClose={onClose} />}
      {editing && (isPending || !data ? <Skeleton className="m-6 h-96" /> : <Body key={data.id} existing={data} onClose={onClose} />)}
    </Dialog>
  );
}
