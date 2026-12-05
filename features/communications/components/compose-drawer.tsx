"use client";

import { Bell, CalendarDays, Check, ChevronDown, Clock, Globe, ImageIcon, Link2, Mail, Megaphone, Search, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { OptionPicker } from "@/components/ui/option-picker";
import { DecisionDialog } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { zonedTimeToIso } from "@/lib/timezone";
import { useToastStore } from "@/stores/toast-store";
import { audienceLabel, audienceSize } from "../api/communications.service";
import { CHANNEL_LABEL, OPEN_TARGETS, SPACES, TIER_COUNT, TIER_LABEL } from "../data/mock";
import { useAnnouncement, useDuplicateAnnouncement, useSaveAnnouncement, useUnschedule } from "../hooks/use-communications";
import type { Announcement, AnnouncementImage, AnnouncementInput, Audience, Channel, OpenTarget, ScheduleZone, Tier } from "../types";
import { CATEGORY_ICON, CHANNEL_ICON, dateTime, shortWhen, useCommsUi } from "./shared";

/** Push shows about two lines; longer messages still go out in full in-app and by email. */
const PUSH_FITS = 140;
const IMAGE_MAX = 2 * 1024 * 1024;
const IMAGE_MIN_WIDTH = 1200;
/** Read the clock in event handlers only. */
const nowMs = () => Date.now();
const TZ = "Africa/Lagos";
const TIERS: Tier[] = ["baby", "boss", "leader"];
const CHANNEL_HINT: Record<Channel, string> = { push: "Sent to the phone", in_app: "Sits under the bell", email: "Lands in their inbox" };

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
            <button type="button" aria-label="Remove image" onClick={() => onChange(undefined)} className="flex size-8 items-center justify-center rounded-md bg-danger-soft text-danger hover:bg-danger/15">
              <Trash2 className="size-4" aria-hidden />
            </button>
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
        <p className="mt-1 text-xs text-ink-subtle">Shown in the in-app announcement, at the top of the email and as the large image on an Android push. iOS crops it to a thumbnail.</p>
      )}
    </div>
  );
}
const GROUP_ICON: Record<OpenTarget["group"], keyof typeof CATEGORY_ICON> = { "Dang Lifestyle": "bag", Spaces: "users", Events: "calendar", Courses: "book", Link: "message" };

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

function AudiencePicker({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Audience>(value);
  const [tiers, setTiers] = useState<Tier[]>(value.kind === "tiers" ? value.tiers : ["baby", "boss"]);
  const [space, setSpace] = useState(value.kind === "space" ? value.spaceId : (SPACES[0]?.id ?? ""));
  const current: Audience = draft.kind === "tiers" ? { kind: "tiers", tiers } : draft.kind === "space" ? { kind: "space", spaceId: space } : { kind: "all" };
  const radio = (kind: Audience["kind"], title: string, hint: string, body?: ReactNode) => (
    <div className={cn("rounded-lg px-3 py-2.5", draft.kind === kind && "bg-surface-page")}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="radio" name="audience" className="mt-1 size-4 accent-brand-500" checked={draft.kind === kind} onChange={() => setDraft(kind === "tiers" ? { kind, tiers } : kind === "space" ? { kind, spaceId: space } : { kind })} />
        <span>
          <span className="block text-sm font-medium text-ink">{title}</span>
          <span className="block text-xs text-ink-subtle">{hint}</span>
        </span>
      </label>
      {draft.kind === kind && body}
    </div>
  );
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
            {audienceLabel(value)} <span className="ml-1 text-xs text-ink-subtle">{audienceSize(value).toLocaleString("en-NG")} people</span>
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
                <span className="text-xs text-ink-subtle">{TIER_COUNT[t]} members</span>
              </label>
            ))}
          </div>
        )}
        {radio(
          "space",
          "A specific space",
          "Only members of one space",
          <select aria-label="Space" value={space} onChange={(e) => setSpace(e.target.value)} className="ml-7 mt-2 h-9 w-[calc(100%-1.75rem)] rounded-lg border border-line bg-white px-2 text-sm">
            {SPACES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.members} members
              </option>
            ))}
          </select>
        )}
        <div className="mt-2 flex items-center justify-between gap-3 border-t border-line px-3 pb-1 pt-3">
          <div>
            <p className="text-sm font-medium">{audienceSize(current).toLocaleString("en-NG")} members selected</p>
            <p className="text-xs text-ink-subtle">{audienceLabel(current).replace(", ", " and ")}</p>
          </div>
          <Button
            size="sm"
            disabled={!audienceSize(current)}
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

function OpensPicker({ value, url, onChange }: { value: string | null; url?: string; onChange: (id: string | null, url?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [link, setLink] = useState(url ?? "");
  const selected = OPEN_TARGETS.find((t) => t.id === value);
  const shown = OPEN_TARGETS.filter((t) => !q || `${t.label} ${t.detail}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map((t) => t.group))];
  const linkOk = /^https?:\/\/\S+\.\S+/.test(link.trim());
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
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search spaces, events, courses and drops" aria-label="Search destinations" className="min-w-0 flex-1 outline-none" />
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
                      aria-selected={t.id === value}
                      tabIndex={0}
                      onClick={() => {
                        onChange(t.id);
                        setOpen(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          onChange(t.id);
                          setOpen(false);
                        }
                      }}
                      className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-page", t.id === value && "bg-brand-50")}
                    >
                      <span className={cn("flex size-7 items-center justify-center rounded-md", g === "Dang Lifestyle" ? "bg-[#fdf0e3] text-[#c2701f]" : "bg-brand-50 text-brand-500")}>
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-ink">{t.label}</span>
                        <span className="block text-xs text-ink-subtle">{t.detail}</span>
                      </span>
                      {t.id === value && <Check className="size-4 text-brand-500" aria-hidden />}
                    </div>
                  );
                })}
            </div>
          ))}
          {groups.length === 0 && <p className="px-3 py-4 text-sm text-ink-subtle">Nothing matches. Paste a link instead.</p>}
        </div>
        <div className="flex gap-2 border-t border-line p-2">
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line px-3 text-sm">
            <Link2 className="size-4 text-ink-subtle" aria-hidden />
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a link" aria-label="Paste a link" className="min-w-0 flex-1 outline-none" />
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
  const readOnly = existing?.status === "sent";
  const [title, setTitle] = useState(existing?.title ?? "");
  const [message, setMessage] = useState(existing?.message ?? "");
  const [channels, setChannels] = useState<Channel[]>(existing?.channels.length ? existing.channels : ["push", "in_app"]);
  const [audience, setAudience] = useState<Audience>(existing?.audience ?? { kind: "all" });
  const [opens, setOpens] = useState<{ id: string | null; url?: string }>({ id: existing?.opensId ?? null, url: existing?.opensUrl });
  const [delivery, setDelivery] = useState<"now" | "schedule">(existing?.status === "scheduled" ? "schedule" : "now");
  const savedZone = existing?.timezone && existing.timezone !== "local" ? existing.timezone : TZ;
  const initial = existing?.status === "scheduled" && existing.at ? zonedParts(existing.at, savedZone) : null;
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
    title: !title.trim() ? "Add a title" : "",
    channels: channels.length ? "" : "Pick at least one channel",
    when: delivery === "schedule" && (!when || (tried !== null && new Date(when).getTime() <= tried + 60_000)) ? "Pick a date and time in the future" : "",
  };
  const ok = !Object.values(problems).some(Boolean);
  const size = audienceSize(audience);
  const opensLabel = opens.id === "link" ? opens.url : OPEN_TARGETS.find((t) => t.id === opens.id)?.label;
  const input = (w: AnnouncementInput["when"]): AnnouncementInput => ({
    title,
    message,
    channels,
    audience,
    opensId: opens.id,
    opensUrl: opens.url,
    image,
    timezone: delivery === "schedule" ? zone : undefined,
    when: w,
  });

  const submit = (w: AnnouncementInput["when"]) =>
    save.mutate(
      { id: existing?.id ?? null, input: input(w) },
      {
        onSuccess: (a) => {
          setConfirming(false);
          onClose();
          if (w === null) toast({ tone: "success", title: "Saved as draft", description: a.title || "Untitled announcement" });
          else if (w === "now") toast({ tone: "success", icon: Megaphone, title: "Announcement sent", description: `Delivered to ${(a.reached ?? size).toLocaleString("en-NG")} members` });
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
                    .catch(() => toast({ tone: "error", title: "Couldn’t undo", description: "It may already have gone out." })),
              },
            });
        },
        onError: (e) => {
          setConfirming(false);
          toast({
            tone: "error",
            title: w === "now" ? "Could not send" : "Couldn’t save",
            description: e instanceof Error ? e.message : "The push service did not respond",
            action: { label: "Retry", onClick: () => submit(w) },
          });
        },
      }
    );

  const primary = () => {
    const now = nowMs();
    setTried(now);
    const past = delivery === "schedule" && (!when || new Date(when).getTime() <= now + 60_000);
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
        {readOnly && existing?.at && (
          <p className="rounded-lg bg-success-soft px-4 py-3 text-sm text-success">
            Sent {dateTime(existing.at)} to {existing.reached?.toLocaleString("en-NG")} members · {existing.reached ? Math.round(((existing.opened ?? 0) / existing.reached) * 100) : 0}% opened
          </p>
        )}
        <div>
          <Label htmlFor="ann-title">Title</Label>
          <input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={Boolean(tried !== null && problems.title) || undefined} className={cn(field, "cursor-text hover:bg-white", tried !== null && problems.title && "border-danger")} />
          {err("title") || <p className="mt-1 text-xs text-ink-subtle">This is the headline members see on their lock screen.</p>}
        </div>
        <div>
          <Label htmlFor="ann-message">Message</Label>
          <textarea
            id="ann-message"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full resize-y rounded-lg border border-line px-3.5 py-3 text-sm outline-none focus:border-brand-500"
          />
          <div className="mt-1 flex justify-between gap-4 text-xs text-ink-subtle">
            <span className={cn(channels.includes("push") && message.length > PUSH_FITS && "text-[#b7791f]")}>
              {channels.includes("push") && message.length > PUSH_FITS
                ? "The push shows the first two lines. In-app and email get the whole message."
                : "No limit. The push shows the first two lines; in-app and email get it all."}
            </span>
            <span className="shrink-0 tabular-nums">{message.length.toLocaleString("en-NG")} characters</span>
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
          <div className="grid gap-3 sm:grid-cols-3">
            {(["push", "in_app", "email"] as Channel[]).map((c) => {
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
          {readOnly ? <p className={field}>{audienceLabel(audience)}</p> : <AudiencePicker value={audience} onChange={setAudience} />}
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
                    A third of members are outside Nigeria. Pick a zone, or send at {clock12(time)} in each member’s own.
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
          {channels.includes("email") && (
            <div className="mt-3 overflow-hidden rounded-xl border border-line bg-white">
              <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-xs text-ink-subtle">
                <Mail className="size-3.5" aria-hidden /> From DANG · <span className="truncate font-medium text-ink">{title || "Your title"}</span>
              </div>
              {image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image.url} alt="" className="aspect-[1200/628] w-full object-cover" />
              )}
              <div className="px-4 py-4">
                <p className="font-heading text-base font-medium text-ink">{title || "Your title"}</p>
                <p className="mt-1.5 whitespace-pre-line text-[13px] leading-5 text-ink-muted">{message || "Your message"}</p>
                <span className="mt-3 inline-flex h-8 items-center rounded-md bg-brand-500 px-3 text-xs font-medium text-white">Open in DANG</span>
              </div>
            </div>
          )}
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
            ["Audience", `${audienceLabel(audience)} · ${size.toLocaleString("en-NG")}`],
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
