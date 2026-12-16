"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Eye,
  FileText,
  Globe,
  ImageIcon,
  Link2,
  ShieldCheck,
  TriangleAlert,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { OptionPicker } from "@/components/ui/option-picker";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { zonedTimeToIso } from "@/lib/timezone";
import { useToastStore } from "@/stores/toast-store";
import { ACCESS_LABEL, ACCESS_ORDER, GROUPS, SERIES, TIMEZONE_OPTIONS, TYPE_LABEL } from "../data/mock";
import { useAudience, useContentItem, useSaveContent } from "../hooks/use-content";
import type { ContentAccess, ContentInput, ContentItem, ContentType, TimeZoneMode } from "../types";
import { AudioField } from "./audio-field";
import { PreviewDialog } from "./preview-dialog";
import { ContentConfirm, formatWhen, TYPE_STYLE, useContentActions } from "./shared";

const TZ_ID: Record<TimeZoneMode, string> = { local: "Africa/Lagos", wat: "Africa/Lagos", lagos: "Africa/Lagos", london: "Europe/London" };
const VIDEO_RE = /^https?:\/\/(www\.)?(youtu\.be\/[\w-]{6,}|youtube\.com\/(watch\?v=|shorts\/|embed\/)[\w-]{6,}|vimeo\.com\/\d+)/i;
const WORDS_PER_MINUTE = 200;
const COVER_MAX = 5 * 1024 * 1024;

const schema = z.object({
  type: z.enum(["video", "audio", "read"]),
  coverUrl: z.string().optional(),
  title: z.string().trim().max(120, "Keep the title under 120 characters"),
  videoUrl: z.string().trim(),
  audio: z.custom<ContentItem["audio"]>().optional(),
  duration: z.string().trim().max(30),
  description: z.string(),
  article: z.string(),
  when: z.enum(["now", "schedule"]),
  date: z.string(),
  time: z.string(),
  timezone: z.enum(["local", "wat", "lagos", "london"]),
  access: z.enum(["everyone", "boss", "leader", "inner"]),
  group: z.string(),
  series: z.string(),
  pinned: z.boolean(),
  push: z.boolean(),
  newBadge: z.boolean(),
});
type Values = z.infer<typeof schema>;

const textOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const wordCount = (html: string) => (textOf(html) ? textOf(html).split(" ").length : 0);

function autoDuration(v: Pick<Values, "type" | "audio" | "article" | "duration">): string {
  if (v.type === "audio") return v.audio?.durationSec ? `${Math.max(1, Math.round(v.audio.durationSec / 60))} min listen` : "";
  if (v.type === "read") {
    const words = wordCount(v.article);
    return words ? `${Math.max(1, Math.round(words / WORDS_PER_MINUTE))} min read` : "";
  }
  const d = v.duration.trim();
  return d && /^\d+$/.test(d) ? `${d} min watch` : d;
}

const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
const hm = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" });
const timeLabel = (t: string) => {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

function defaults(item: ContentItem | undefined): Values {
  // New content defaults to tomorrow at 6:00 AM, like the design.
  const tomorrow = new Date(Date.now() + 86_400_000);
  const when = item?.publishAt && item.status === "scheduled" ? new Date(item.publishAt) : null;
  return {
    type: item?.type ?? "video",
    coverUrl: item?.coverUrl,
    title: item?.title ?? "",
    videoUrl: item?.videoUrl ?? "",
    audio: item?.audio,
    duration: item?.type === "video" ? item.durationLabel : "",
    description: item?.description ?? "",
    article: item?.article ?? "",
    when: item ? (item.status === "scheduled" ? "schedule" : "now") : "schedule",
    date: when ? ymd(when) : ymd(tomorrow),
    time: when ? hm(when) : "06:00",
    timezone: item?.timezone ?? "local",
    access: item?.access ?? "everyone",
    group: item?.group ?? "Business",
    series: item?.series ?? "",
    pinned: item?.pinned ?? true,
    push: item?.push ?? true,
    newBadge: item?.newBadge ?? true,
  };
}

function toInput(v: Values): ContentInput {
  return {
    type: v.type,
    title: v.title.trim() || "Untitled",
    description: v.type === "read" ? "" : v.description,
    article: v.type === "read" ? v.article : "",
    coverUrl: v.coverUrl,
    videoUrl: v.type === "video" ? v.videoUrl.trim() : undefined,
    audio: v.type === "audio" ? v.audio : undefined,
    durationLabel: autoDuration(v),
    access: v.access,
    group: v.group,
    series: v.series || undefined,
    timezone: v.timezone,
    pinned: v.pinned,
    push: v.push,
    newBadge: v.newBadge,
  };
}

/** Problems that block publishing (drafts can be saved with any of these). */
function publishProblems(v: Values): Partial<Record<keyof Values, string>> {
  const p: Partial<Record<keyof Values, string>> = {};
  if (v.title.trim().length < 3) p.title = "Add a title before publishing";
  if (v.type === "video" && !VIDEO_RE.test(v.videoUrl.trim())) p.videoUrl = "Paste a YouTube or Vimeo link";
  if (v.type === "audio" && !v.audio) p.audio = "Upload the audio file";
  if (v.type === "read" && wordCount(v.article) < 20) p.article = "Write at least a few sentences";
  if (v.when === "schedule") {
    if (!v.date || !v.time) p.date = "Pick a date and time";
    else if (new Date(zonedTimeToIso(v.date, v.time, TZ_ID[v.timezone])).getTime() <= Date.now()) p.date = "Pick a time in the future";
  }
  return p;
}

const CHANGE_LABEL: Partial<Record<keyof Values, string>> = {
  coverUrl: "the cover",
  title: "the title",
  videoUrl: "the video link",
  audio: "the audio",
  duration: "the duration",
  description: "the description",
  article: "the article",
  type: "the type",
  when: "the schedule",
  date: "the schedule",
  time: "the schedule",
  timezone: "the time zone",
  access: "who can open it",
  pinned: "the home screen settings",
  push: "the home screen settings",
  newBadge: "the home screen settings",
};

function listPhrase(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "this content";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function Section({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      {title && <h2 className="border-b border-line px-5 py-4 font-heading text-lg font-medium">{title}</h2>}
      <div className="space-y-5 p-5">{children}</div>
    </Card>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-ink">{label}</p>
      {children}
      {(error ?? hint) && <p className={cn("mt-1.5 text-xs", error ? "text-danger" : "text-ink-subtle")}>{error ?? hint}</p>}
    </div>
  );
}

const fieldCls = "h-12 w-full rounded-lg border border-line bg-white px-4 text-[15px] text-ink placeholder:text-ink-subtle focus:border-brand-500 focus:outline-none";

function RadioCard({ checked, onSelect, title, detail }: { checked: boolean; onSelect: () => void; title: string; detail: string }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border p-4", checked ? "border-brand-500 bg-brand-50/40" : "border-line hover:border-brand-200")}>
      <input type="radio" checked={checked} onChange={onSelect} className="size-[18px] accent-brand-500" />
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block text-xs text-ink-subtle">{detail}</span>
      </span>
    </label>
  );
}

function ToggleRow({ title, detail, checked, onChange }: { title: string; detail: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block text-xs text-ink-subtle">{detail}</span>
      </span>
      <Switch checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-6 w-11 [&>span:last-child]:size-5 [&>span:last-child]:peer-checked:translate-x-5" />
    </label>
  );
}

export function EditContentScreen({ contentId }: { contentId: string }) {
  const { data, isPending, isError } = useContentItem(contentId);
  if (isPending) return <Skeleton className="h-[700px]" />;
  if (isError)
    return (
      <Card className="p-10 text-center text-sm text-ink-muted">
        This content doesn’t exist or was deleted.
      </Card>
    );
  // Keyed by id only: a refetch after saving must not remount the editor mid-publish.
  return <ContentEditor key={data.id} item={data} />;
}

export function ContentEditor({ item }: { item?: ContentItem }) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const save = useSaveContent();
  const reach = useAudience();
  const actions = useContentActions();
  const coverRef = useRef<HTMLInputElement>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"publish" | "preview" | "leave" | null>(null);
  const [savedAt, setSavedAt] = useState<string | undefined>(item?.updatedAt);

  const {
    register,
    control,
    getValues,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults(item) });
  const v = useWatch({ control }) as Values;
  const status = item?.status ?? "draft";
  const live = status === "published";
  const audience = reach[v.access];
  const duration = autoDuration(v);
  const videoOk = VIDEO_RE.test(v.videoUrl.trim());

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const changed = [...new Set(Object.keys(dirtyFields).map((k) => CHANGE_LABEL[k as keyof Values]).filter((x): x is string => Boolean(x)))];

  const persist = async ({ stay = true } = {}): Promise<ContentItem | null> => {
    try {
      const saved = await save.mutateAsync({ id: item?.id ?? null, input: toInput(getValues()) });
      setSavedAt(saved.updatedAt);
      reset(getValues());
      // A new draft moves to its edit URL; when publishing we leave for the list instead.
      if (!item && stay) router.replace(`/content/${saved.id}/edit`);
      return saved;
    } catch {
      toast({ tone: "error", title: "Couldn’t save", description: "Please try again." });
      return null;
    }
  };

  const saveDraft = async () => {
    const saved = await persist();
    if (saved) toast({ tone: "success", title: live ? "Changes saved" : "Draft saved", description: saved.title });
  };

  const checkPublish = (): boolean => {
    clearErrors();
    const problems = publishProblems(getValues());
    const keys = Object.keys(problems) as (keyof Values)[];
    keys.forEach((k) => setError(k, { message: problems[k] }));
    if (keys.length) toast({ tone: "error", title: "A few things are missing", description: problems[keys[0]!] });
    return keys.length === 0;
  };

  const confirmPublish = async () => {
    const values = getValues();
    const saved = await persist({ stay: false });
    if (!saved) return;
    const ok = await actions.publish(
      saved,
      values.when === "now" ? { when: "now" } : { when: "schedule", at: zonedTimeToIso(values.date, values.time, TZ_ID[values.timezone]), timezone: values.timezone }
    );
    setDialog(null);
    if (ok) router.push("/content");
    else if (!item) router.replace(`/content/${saved.id}/edit`);
  };

  const primary = live ? "Save changes" : v.when === "now" ? "Publish" : "Schedule";
  const onPrimary = () => {
    if (!checkPublish()) return;
    if (live) void saveDraft();
    else setDialog("publish");
  };

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) return setCoverError("Use a PNG or JPG image.");
    if (file.size > COVER_MAX) return setCoverError("Keep the cover under 5 MB.");
    setCoverError(null);
    const r = new FileReader();
    r.onload = () => setValue("coverUrl", String(r.result), { shouldDirty: true });
    r.readAsDataURL(file);
  };

  const tzHint =
    v.timezone === "local"
      ? `Lagos, London and New York all get it at ${timeLabel(v.time)} their time.`
      : v.timezone === "wat"
        ? `Everyone gets it at the same moment: ${timeLabel(v.time)} WAT.`
        : v.timezone === "lagos"
          ? `Only members in Lagos get it, at ${timeLabel(v.time)} WAT.`
          : `Only members in London get it, at ${timeLabel(v.time)} GMT.`;

  const typeTabs: ContentType[] = ["video", "audio", "read"];

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => (isDirty ? setDialog("leave") : router.push("/content"))}
        className="inline-flex items-center gap-2 text-[15px] font-medium text-ink hover:text-brand-500"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to Content
      </button>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm text-ink-subtle">
            <Badge tone={live ? "success" : status === "scheduled" ? "warning" : "neutral"} className="bg-surface-page px-2 py-1 text-[12px]">
              {live ? "Published" : status === "scheduled" ? "Scheduled" : "Draft"}
            </Badge>
            {savedAt ? `Last saved ${new Date(savedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}` : "Not saved yet"}
            {isDirty && <span className="text-[#b5652b]">• Unsaved changes</span>}
          </p>
          <h1 className="mt-2 font-heading text-[30px] font-medium">{item ? "Edit content" : "New content"}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          {!live && (
            <Button variant="outline" size="lg" onClick={() => void saveDraft()} loading={save.isPending && dialog === null}>
              Save draft
            </Button>
          )}
          <Button variant="outline" size="lg" leftIcon={<Eye className="size-4" aria-hidden />} onClick={() => setDialog("preview")}>
            Preview
          </Button>
          <Button variant="dark" size="lg" onClick={onPrimary} loading={live && save.isPending}>
            {primary}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Section>
          <Field label="Type">
            <div role="radiogroup" aria-label="Content type" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-page p-1">
              {typeTabs.map((t) => {
                const s = TYPE_STYLE[t];
                const on = v.type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={live && !on}
                    onClick={() => setValue("type", t, { shouldDirty: true })}
                    className={cn(
                      "flex h-11 items-center justify-center gap-2 rounded-lg text-[15px] transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      on ? "bg-white font-medium text-ink shadow-card" : "text-ink-muted hover:text-ink"
                    )}
                  >
                    <s.Icon className={cn("size-4", on && s.pill.split(" ").find((c) => c.startsWith("text-")))} aria-hidden />
                    {TYPE_LABEL[t]}
                  </button>
                );
              })}
            </div>
            {live && <p className="mt-1.5 text-xs text-ink-subtle">The type can’t change once content is published.</p>}
          </Field>

          <Field label="Cover image" hint="This is the thumbnail on the card members see on Dang Hub." error={coverError ?? undefined}>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pickCover(e.dataTransfer.files[0]);
              }}
              className="relative overflow-hidden rounded-xl border border-dashed border-line"
            >
              {v.coverUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={v.coverUrl} alt="Cover preview" className="h-[200px] w-full object-cover" />
                  <div className="absolute bottom-3 right-3 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => coverRef.current?.click()}>Replace</Button>
                    <Button size="sm" variant="outline" onClick={() => setValue("coverUrl", undefined, { shouldDirty: true })}>Remove</Button>
                  </div>
                </>
              ) : (
                <button type="button" onClick={() => coverRef.current?.click()} className="flex h-[150px] w-full flex-col items-center justify-center gap-1.5 hover:bg-surface-page">
                  <ImageIcon className="size-6 text-brand-500" aria-hidden />
                  <span className="text-[15px] font-medium text-ink">Drop an image, or browse</span>
                  <span className="text-xs text-ink-subtle">PNG or JPG • recommended 1280×720</span>
                </button>
              )}
              <input ref={coverRef} type="file" accept="image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-label="Upload cover image" onChange={(e) => { pickCover(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
          </Field>

          <Field label="Title" error={errors.title?.message}>
            <input {...register("title")} placeholder="What members will see on the card" aria-invalid={Boolean(errors.title) || undefined} className={cn(fieldCls, errors.title && "border-danger")} />
          </Field>

          {v.type === "video" && (
            <>
              <Field label="Video link" hint="Paste a YouTube or Vimeo link. The app embeds the player, it does not host or upload video." error={errors.videoUrl?.message}>
                <div className={cn("flex h-12 items-center gap-3 rounded-lg border bg-white px-4 focus-within:border-brand-500", errors.videoUrl ? "border-danger" : "border-line")}>
                  <Link2 className="size-4 shrink-0 text-ink-muted" aria-hidden />
                  <input {...register("videoUrl")} placeholder="https://youtu.be/…" aria-label="Video link" className="min-w-0 flex-1 bg-transparent text-[15px] focus:outline-none" />
                  {videoOk && <Badge tone="success">Linked</Badge>}
                </div>
              </Field>
              <Field label="Duration" hint="Shows on the card as the small pill. Leave it empty if you don’t want a pill.">
                <input {...register("duration")} placeholder="8 min watch" className={fieldCls} />
              </Field>
            </>
          )}

          {v.type === "audio" && (
            <>
              <Field label="Audio file" hint="MP3 or M4A up to 200 MB. Members stream it inside the app, the file is never downloadable.">
                <Controller
                  control={control}
                  name="audio"
                  render={({ field }) => (
                    <AudioField
                      value={field.value}
                      error={errors.audio?.message}
                      onChange={(a) => {
                        field.onChange(a);
                        if (a) clearErrors("audio");
                      }}
                    />
                  )}
                />
              </Field>
              <AutoDuration value={duration} hint="Read from the file you uploaded. Shows on the card as the small pill." empty="Upload the file to work this out" />
            </>
          )}

          {v.type === "read" && <AutoDuration value={duration} hint="Counted from the length of the article. Shows on the card as the small pill." empty="Write the article to work this out" />}

          {v.type === "read" ? (
            <Field label="Article" hint="This is the content itself. Members read it in the app, there is nothing else to open." error={errors.article?.message}>
              <Controller
                control={control}
                name="article"
                render={({ field }) => <RichTextEditor key={`article-${item?.id ?? "new"}`} label="Article" value={field.value} onChange={field.onChange} invalid={Boolean(errors.article)} placeholder="Start writing…" />}
              />
            </Field>
          ) : (
            <Field label="Description" hint="A short blurb that sits under the title when a member opens it.">
              <Controller
                control={control}
                name="description"
                render={({ field }) => <RichTextEditor key={`desc-${item?.id ?? "new"}`} label="Description" value={field.value} onChange={field.onChange} placeholder="What is this about?" />}
              />
            </Field>
          )}
        </Section>

        <div className="space-y-5 xl:sticky xl:top-6">
          <Section title="Publishing">
            {live ? (
              <p className="text-sm text-ink-muted">
                Published {item?.publishAt ? formatWhen(item.publishAt) : ""}. Use <span className="text-ink">Unpublish</span> from the content list to take it down.
              </p>
            ) : (
              <>
                <Field label="When it goes live" error={errors.date?.message}>
                  <div className="space-y-3">
                    <RadioCard checked={v.when === "now"} onSelect={() => setValue("when", "now", { shouldDirty: true })} title="Publish now" detail="Goes live as soon as you hit publish" />
                    <RadioCard checked={v.when === "schedule"} onSelect={() => setValue("when", "schedule", { shouldDirty: true })} title="Schedule" detail="Pick a date and time" />
                  </div>
                </Field>
                {v.when === "schedule" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="relative">
                        <span className="sr-only">Date</span>
                        <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                        <input type="date" {...register("date")} className={cn(fieldCls, "pl-10 text-sm", errors.date && "border-danger")} />
                      </label>
                      <label className="relative">
                        <span className="sr-only">Time</span>
                        <Clock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                        <input type="time" {...register("time")} className={cn(fieldCls, "pl-10 text-sm", errors.date && "border-danger")} />
                      </label>
                    </div>
                    <Field label="Time zone" hint={tzHint}>
                      <OptionPicker
                        label="Time zone"
                        value={v.timezone}
                        onChange={(t) => setValue("timezone", t, { shouldDirty: true })}
                        leadingIcon={<Globe className="size-4 text-brand-500" aria-hidden />}
                        options={TIMEZONE_OPTIONS.map((o, i) => ({
                          ...o,
                          description: o.value === "local" ? `${timeLabel(v.time)} wherever they are` : o.value === "wat" ? `${timeLabel(v.time)} WAT for all members` : o.description,
                          divider: i === 2,
                        }))}
                        className="h-12"
                      />
                    </Field>
                  </>
                )}
              </>
            )}
          </Section>

          <Section title="Access">
            <Field label="Who can open this">
              <OptionPicker
                label="Who can open this"
                value={v.access}
                onChange={(a: ContentAccess) => setValue("access", a, { shouldDirty: true })}
                className="h-12"
                options={ACCESS_ORDER.map((a) => ({
                  value: a,
                  label: ACCESS_LABEL[a],
                  description: `${a === "everyone" ? "All " : ""}${reach[a].toLocaleString("en-NG")} members`,
                }))}
              />
            </Field>
            <p className="flex gap-2.5 rounded-lg bg-brand-50 p-3.5 text-[13px] leading-5 text-brand-700">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              Founder content is never shareable outside the app and does not appear in search.
            </p>
          </Section>

          <Section title="Group and series">
            <Field label="Group">
              <OptionPicker
                label="Group"
                value={v.group}
                onChange={(g: string) => setValue("group", g, { shouldDirty: true })}
                className="h-12"
                options={GROUPS.map((g) => ({ value: g, label: g }))}
              />
            </Field>
            <Field label="Series" hint="Optional. Pieces in a series are grouped together on Dang Hub.">
              <OptionPicker
                label="Series"
                value={v.series}
                onChange={(x: string) => setValue("series", x, { shouldDirty: true })}
                className="h-12"
                options={[{ value: "", label: "Not in a series" }, ...SERIES.map((x, i) => ({ value: x, label: x, divider: i === 0 }))]}
              />
            </Field>
          </Section>

          <Section title="On the home screen">
            <div className="divide-y divide-line">
              <ToggleRow title="Pin to the top of Dang Hub" detail="Stays above everything until you unpin it" checked={v.pinned} onChange={(c) => setValue("pinned", c, { shouldDirty: true })} />
              <ToggleRow title="Send a push when it goes live" detail={v.when === "schedule" && !live ? "One notification, at the scheduled time" : "One notification, when you publish"} checked={v.push} onChange={(c) => setValue("push", c, { shouldDirty: true })} />
              <ToggleRow title="Show the NEW badge" detail="Drops off by itself after 48 hours" checked={v.newBadge} onChange={(c) => setValue("newBadge", c, { shouldDirty: true })} />
            </div>
          </Section>
        </div>
      </div>

      <Dialog open={dialog === "publish"} onClose={() => setDialog(null)} label="Publish" placement="center" className="w-full max-w-[460px]">
        <div className="relative p-7">
          <button type="button" onClick={() => setDialog(null)} aria-label="Close" className="absolute right-5 top-5 rounded-md p-1 text-ink-muted hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
          <span className="flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-500">
            <FileText className="size-6" aria-hidden />
          </span>
          <h2 className="mt-5 font-heading text-[22px] font-medium">
            {v.when === "now" ? "Publish" : "Schedule"} this to {audience.toLocaleString("en-NG")} members?
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            <span className="text-ink">{v.title.trim() || "Untitled"}</span>{" "}
            {v.when === "now" ? "goes live straight away" : `goes live ${formatWhen(zonedTimeToIso(v.date, v.time, TZ_ID[v.timezone]))}`}
            {v.pinned ? " and sits pinned at the top of Dang Hub." : "."}
          </p>
          <dl className="mt-5 space-y-2.5 rounded-lg bg-surface-page p-4 text-[13px]">
            {[
              ["Type", `${TYPE_LABEL[v.type]}${duration ? ` • ${duration}` : ""}`],
              ["Access", ACCESS_LABEL[v.access]],
              ["Group", v.series ? `${v.group} • ${v.series}` : v.group],
              ["Push", v.push ? (v.when === "now" ? "Sent at the same moment" : "Sent at the scheduled time") : "No push"],
              ["Pinned", v.pinned ? "Top of Dang Hub" : "Not pinned"],
            ].map(([k, val]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="text-right text-ink">{val}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="outline" size="lg" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button size="lg" loading={save.isPending || actions.publishing} onClick={() => void confirmPublish()}>
              {v.when === "now" ? "Publish now" : "Schedule"}
            </Button>
          </div>
        </div>
      </Dialog>

      <PreviewDialog
        open={dialog === "preview"}
        onClose={() => setDialog(null)}
        publishLabel={primary}
        onPublish={() => {
          setDialog(null);
          onPrimary();
        }}
        data={{
          type: v.type,
          title: v.title,
          durationLabel: duration,
          coverUrl: v.coverUrl,
          body: v.type === "read" ? v.article : v.description,
          newBadge: v.newBadge,
          replies: item?.replies ?? 0,
          dateLabel: new Date(v.when === "schedule" && !live ? zonedTimeToIso(v.date || ymd(new Date()), v.time || "06:00", TZ_ID[v.timezone]) : (item?.publishAt ?? new Date().toISOString())).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }),
        }}
      />

      <ContentConfirm
        open={dialog === "leave"}
        icon={<TriangleAlert className="size-6" aria-hidden />}
        iconClassName="bg-[#f7e8dc] text-[#b5652b]"
        title="Leave without saving?"
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        confirmClassName="bg-ink hover:bg-ink/90"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          reset();
          router.push("/content");
        }}
      >
        You have changes to {listPhrase(changed)} that are not saved yet.
      </ContentConfirm>

      {actions.dialogs}
    </div>
  );
}

function AutoDuration({ value, hint, empty }: { value: string; hint: string; empty: string }) {
  return (
    <Field label="Duration" hint={hint}>
      <div className="flex h-12 items-center justify-between rounded-lg border border-line bg-surface-page px-4">
        <span className={cn("text-[15px]", value ? "text-ink" : "text-ink-subtle")}>{value || empty}</span>
        {value && <span className="rounded-md bg-white px-2.5 py-1 text-xs text-ink-muted">Worked out for you</span>}
      </div>
    </Field>
  );
}
