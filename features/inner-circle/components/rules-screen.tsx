"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, Flag, MessageSquare, Pencil, ShieldCheck, Trash2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { Switch } from "@/components/ui/switch";
import { useNow } from "@/features/reminders/hooks/use-starting-soon";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { icKeys, useCircleRules, useInnerCircleUi, useUpdateCircleSettings } from "../hooks/use-inner-circle";
import type { CircleSettings, Defaulter, Guideline, LadderConsequence, LadderStep, OnMatch, QuietPeriod, RulesSummary, SlowMode, StrikeReset, WhoCanPost } from "../types";
import { FlaggedCard, NamedRulesCard } from "./named-rules";

const WHO: { value: WhoCanPost; label: string }[] = [
  { value: "all", label: "All members" },
  { value: "admins_hosts", label: "Admins & hosts" },
  { value: "admins", label: "Admins only" },
];
const SLOW: { value: SlowMode; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "10s", label: "1 message / 10 sec" },
  { value: "30s", label: "1 message / 30 sec" },
  { value: "1m", label: "1 message / minute" },
  { value: "5m", label: "1 message / 5 min" },
];
const QUIET: { value: QuietPeriod; label: string }[] = [
  { value: "none", label: "None" },
  { value: "24h", label: "First 24 hours" },
  { value: "3d", label: "First 3 days" },
  { value: "7d", label: "First week" },
];
const MATCH: { value: OnMatch; label: string }[] = [
  { value: "hide_notify", label: "Hide & notify admins" },
  { value: "hide", label: "Hide quietly" },
  { value: "flag", label: "Post it, flag for admins" },
];
const RESET: { value: StrikeReset; label: string }[] = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
];

const ORD = ["1st", "2nd", "3rd", "4th", "5th"];
const STEP_CLS: Record<LadderConsequence, string> = { warning: "bg-warning-soft text-[#b7791f]", mute: "bg-danger-soft text-danger", removal: "bg-surface-page text-ink" };
const STEP_OPTIONS = [
  { value: "warning", label: "Warning" },
  { value: "mute:1", label: "Mute 1 hour" },
  { value: "mute:8", label: "Mute 8 hours" },
  { value: "mute:24", label: "Mute 24 hours" },
  { value: "mute:72", label: "Mute 3 days" },
  { value: "mute:168", label: "Mute 7 days" },
  { value: "removal", label: "Remove from circle" },
];
const stepValue = (s: LadderStep) => (s.consequence === "mute" ? `mute:${s.muteHours ?? 24}` : s.consequence);
const stepOf = (v: string): LadderStep => (v.startsWith("mute:") ? { consequence: "mute", muteHours: Number(v.slice(5)) } : { consequence: v as LadderConsequence });
const STEP_HINT: Record<LadderConsequence, string> = { warning: "Member sees the rule they broke", mute: "Can read, can’t post", removal: "Needs admin approval to rejoin" };

function Box({ icon, title, hint, aside, children }: { icon: ReactNode; title: string; hint: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-6">
      <div className="flex items-start gap-4 border-b border-line pb-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-medium text-ink">{title}</h2>
          <p className="text-sm text-ink-muted">{hint}</p>
        </div>
        {aside}
      </div>
      <div className="pt-5">{children}</div>
    </Card>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <p className="text-[15px] font-medium text-ink">{label}</p>
        {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/** "2h ago", "Yesterday", "2 days ago" */
function ago(iso: string, now: number) {
  const h = Math.round((now - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return "Just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}

export function RulesScreen() {
  const now = useNow(60_000);
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const { data, error } = useCircleRules();
  const update = useUpdateCircleSettings();
  const openStrikes = useInnerCircleUi((s) => s.setStrikesFor);
  const [editing, setEditing] = useState<{ id: string | null; text: string } | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [allDefaulters, setAllDefaulters] = useState(false);
  const [deleting, setDeleting] = useState<Guideline | null>(null);

  if (error && !data) return <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">Couldn’t load the circle rules: {errorMessage(error)}</p>;
  if (!data)
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
          <Skeleton className="h-[600px] rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );

  const c = data.settings;
  /** Rules apply instantly: show the change at once, then save. */
  const set = (patch: Partial<CircleSettings>, done?: string) => {
    qc.setQueryData<RulesSummary>(icKeys.rules(), (old) => (old ? { ...old, settings: { ...old.settings, ...patch } } : old));
    qc.setQueryData<CircleSettings>(icKeys.settings(), (old) => (old ? { ...old, ...patch } : old));
    update.mutate(patch, {
      onSuccess: () => done && toast({ tone: "success", title: done }),
      onError: (e) => {
        void qc.invalidateQueries({ queryKey: icKeys.rules() });
        toast({ tone: "error", title: "Couldn’t save that rule", description: errorMessage(e) });
      },
    });
  };

  const saveGuideline = () => {
    if (!editing) return;
    const text = editing.text.trim();
    if (!text) return setEditing(null);
    const guidelines: Guideline[] = editing.id
      ? c.guidelines.map((g) => (g.id === editing.id ? { ...g, text } : g))
      : [...c.guidelines, { id: `new-${c.guidelines.length}`, text }];
    set({ guidelines }, editing.id ? "Guideline updated" : "Guideline added");
    setEditing(null);
  };

  const addWord = () => {
    const w = (word ?? "").trim();
    if (w && !c.blocked.some((b) => b.toLowerCase() === w.toLowerCase())) set({ blocked: [...c.blocked, w] }, `“${w}” is blocked`);
    setWord(null);
  };

  const setLadder = (ladder: LadderStep[]) => set({ ladder }, "Strike ladder saved");

  const shown: Defaulter[] = allDefaulters ? data.defaulters : data.defaulters.slice(0, 3);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="flex items-center gap-3 font-heading text-2xl font-medium">
          Circle rules <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-500">{data.activeRules} active</span>
        </h2>
        <p className="mt-1 text-sm text-ink-muted">Set what members can do in {c.name}. Rules apply instantly on web and mobile.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="space-y-6">
          <Box
            icon={<ShieldCheck className="size-5" aria-hidden />}
            title="Community guidelines"
            hint="Shown to members before they join and pinned in Group info."
            aside={<Switch checked={c.guidelinesOn} onChange={(e) => set({ guidelinesOn: e.target.checked })} aria-label="Show community guidelines" />}
          >
            <div className={cn(!c.guidelinesOn && "pointer-events-none opacity-50")} aria-disabled={!c.guidelinesOn}>
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  <span className="block text-[15px] font-medium text-ink">Members must accept before joining</span>
                  <span className="block text-xs text-ink-subtle">New members read the guidelines and tick “I agree” to enter.</span>
                </span>
                <Switch checked={c.requireAccept} onChange={(e) => set({ requireAccept: e.target.checked })} />
              </label>
              <SortableList
                className="mt-4 space-y-2.5"
                items={c.guidelines}
                onReorder={(guidelines) => set({ guidelines }, "Order saved")}
                renderItem={(g, handle) => {
                  const i = c.guidelines.indexOf(g);
                  return editing?.id === g.id ? (
                    <GuidelineInput value={editing.text} onChange={(text) => setEditing({ id: g.id, text })} onSave={saveGuideline} onCancel={() => setEditing(null)} />
                  ) : (
                    <div className="flex items-center gap-3 rounded-lg bg-surface-page px-3 py-3">
                      {handle}
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-medium text-white">{i + 1}</span>
                      <span className="flex-1 text-[15px] text-ink">{g.text}</span>
                      <button type="button" onClick={() => setEditing({ id: g.id, text: g.text })} aria-label={`Edit “${g.text}”`} className="rounded p-1 text-ink-muted hover:bg-black/5 hover:text-ink">
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(g)}
                        aria-label={`Delete “${g.text}”`}
                        className="rounded p-1 text-danger hover:bg-danger-soft"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  );
                }}
              />
              {editing?.id === null ? (
                <div className="mt-2.5">
                  <GuidelineInput value={editing.text} onChange={(text) => setEditing({ id: null, text })} onSave={saveGuideline} onCancel={() => setEditing(null)} />
                </div>
              ) : (
                <button type="button" onClick={() => setEditing({ id: null, text: "" })} className="mt-4 text-[15px] font-medium text-brand-500 hover:underline">
                  + Add guideline
                </button>
              )}
            </div>
          </Box>

          <Box icon={<MessageSquare className="size-5" aria-hidden />} title="Posting rules" hint="Control who can post and what they can share.">
            <div className="divide-y divide-line/60">
              <Row label="Who can post">
                <div className="w-[220px]"><Select className="h-11" value={c.whoCanPost} onChange={(e) => set({ whoCanPost: e.target.value as WhoCanPost })} options={WHO} aria-label="Who can post" /></div>
              </Row>
              <Row label="Slow mode" hint="Limits how often each member can send a message.">
                <div className="w-[220px]"><Select className="h-11" value={c.slowMode} onChange={(e) => set({ slowMode: e.target.value as SlowMode })} options={SLOW} aria-label="Slow mode" /></div>
              </Row>
              <Row label="Allow links" hint="When off, links are blocked and the member sees why.">
                <Switch checked={c.allowLinks} onChange={(e) => set({ allowLinks: e.target.checked })} aria-label="Allow links" />
              </Row>
              <Row label="Allow photos, videos & docs">
                <Switch checked={c.allowMedia} onChange={(e) => set({ allowMedia: e.target.checked })} aria-label="Allow photos, videos and docs" />
              </Row>
              <Row label="Allow voice notes">
                <Switch checked={c.allowVoice} onChange={(e) => set({ allowVoice: e.target.checked })} aria-label="Allow voice notes" />
              </Row>
              <Row label="Who can start audio rooms">
                <div className="w-[220px]"><Select className="h-11" value={c.audioRooms} onChange={(e) => set({ audioRooms: e.target.value as WhoCanPost })} options={WHO} aria-label="Who can start audio rooms" /></div>
              </Row>
              <Row label="New member quiet period" hint="New members can read but not post at first.">
                <div className="w-[220px]"><Select className="h-11" value={c.quietPeriod} onChange={(e) => set({ quietPeriod: e.target.value as QuietPeriod })} options={QUIET} aria-label="New member quiet period" /></div>
              </Row>
            </div>
          </Box>

          <Box icon={<Flag className="size-5" aria-hidden />} title="Content filters" hint="Automatically catch messages that break the rules.">
            <p className="text-[15px] font-medium text-ink">Blocked words & phrases</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {c.blocked.map((b) => (
                <li key={b} className="inline-flex items-center gap-1.5 rounded-full border border-danger/20 bg-danger-soft px-3 py-1 text-sm text-danger">
                  {b}
                  <button type="button" onClick={() => set({ blocked: c.blocked.filter((x) => x !== b) }, `“${b}” is allowed again`)} aria-label={`Unblock “${b}”`} className="rounded-full p-0.5 hover:bg-danger/10">
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            {word === null ? (
              <button type="button" onClick={() => setWord("")} className="mt-3 rounded-full border border-line px-3 py-1 text-sm font-medium text-brand-500 hover:bg-brand-50">
                + Add word
              </button>
            ) : (
              <form
                className="mt-3 flex max-w-sm gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addWord();
                }}
              >
                <input
                  autoFocus
                  value={word}
                  maxLength={60}
                  onChange={(e) => setWord(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setWord(null)}
                  placeholder="Word or phrase"
                  aria-label="Word or phrase to block"
                  className="h-9 flex-1 rounded-lg border border-line px-3 text-sm focus:border-brand-500 focus:outline-none"
                />
                <button type="submit" disabled={!word.trim()} className="rounded-lg bg-brand-500 px-3 text-sm font-medium text-white disabled:opacity-50">
                  Block
                </button>
              </form>
            )}
            <div className="mt-4 divide-y divide-line/60 border-t border-line/60">
              <Row label="When a message matches">
                <div className="w-[220px]"><Select className="h-11" value={c.onMatch} onChange={(e) => set({ onMatch: e.target.value as OnMatch })} options={MATCH} aria-label="When a message matches" /></div>
              </Row>
              <Row label="Auto-flag repeated messages" hint="Same message sent 3+ times in 5 minutes.">
                <Switch checked={c.autoFlag} onChange={(e) => set({ autoFlag: e.target.checked })} aria-label="Auto-flag repeated messages" />
              </Row>
            </div>
          </Box>

          <NamedRulesCard />
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-[17px] font-medium text-ink">When rules are broken</h2>
            <ol className="mt-4 space-y-3">
              {c.ladder.map((step, i) => (
                <li key={i} className="flex items-center gap-3">
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg text-xs font-semibold", STEP_CLS[step.consequence])}>{ORD[i]}</span>
                  <span className="min-w-0 flex-1">
                    <Select
                      className="h-9 text-sm"
                      value={stepValue(step)}
                      aria-label={`${ORD[i]} strike`}
                      onChange={(e) => setLadder(c.ladder.map((x, j) => (j === i ? stepOf(e.target.value) : x)))}
                      options={i < c.ladder.length - 1 ? STEP_OPTIONS.filter((o) => o.value !== "removal") : STEP_OPTIONS}
                    />
                    <span className="mt-0.5 block text-xs text-ink-subtle">{STEP_HINT[step.consequence]}</span>
                  </span>
                  {c.ladder.length > 1 && i === c.ladder.length - 1 && (
                    <button type="button" onClick={() => setLadder(c.ladder.slice(0, -1))} aria-label={`Remove the ${ORD[i]} step`} className="rounded p-1 text-ink-subtle hover:bg-danger-soft hover:text-danger">
                      <X className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {c.ladder.length < 5 && (
              <button
                type="button"
                onClick={() => {
                  const last = c.ladder.at(-1);
                  // Removal has to stay last: the new step goes before it.
                  setLadder(last?.consequence === "removal" ? [...c.ladder.slice(0, -1), { consequence: "mute", muteHours: 72 }, last] : [...c.ladder, { consequence: "removal" }]);
                }}
                className="mt-3 text-sm font-medium text-brand-500 hover:underline"
              >
                + Add step
              </button>
            )}
            <p className="mt-2 text-xs text-ink-subtle">Strikes past the last step repeat it.</p>
            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-[15px] font-medium text-ink">Strikes reset after</span>
              <div className="w-[130px]"><Select className="h-11" value={c.strikeReset} onChange={(e) => set({ strikeReset: e.target.value as StrikeReset })} options={RESET} aria-label="Strikes reset after" /></div>
            </div>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3">
              <span className="text-[15px] font-medium text-ink">Email the member</span>
              <Switch checked={c.emailMember} onChange={(e) => set({ emailMember: e.target.checked })} />
            </label>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-medium text-ink">Circle Defaulters</h2>
              <span className="text-xs text-ink-subtle">Last 7 days</span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2">
              {(
                [
                  ["warned", "Warned", "bg-warning-soft text-[#b7791f]"],
                  ["muted", "Muted", "bg-brand-50 text-brand-500"],
                  ["removed", "Removed", "bg-danger-soft text-danger"],
                ] as const
              ).map(([k, label, cls]) => (
                <div key={k} className={cn("flex flex-col-reverse rounded-lg px-3 py-2.5", cls)}>
                  <dt className="text-xs opacity-80">{label}</dt>
                  <dd className="text-xl font-medium">{data.counts[k]}</dd>
                </div>
              ))}
            </dl>
            {data.defaulters.length === 0 ? (
              <p className="mt-5 flex items-center gap-2 text-sm text-ink-muted">
                <Check className="size-4 text-success" aria-hidden /> Nobody broke a rule this week.
              </p>
            ) : (
              <ul className="mt-4 space-y-1">
                {shown.map((d) => (
                  <li key={d.id}>
                    <button type="button" onClick={() => d.memberId && openStrikes(d.memberId)} className="-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-page">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-ink">{d.name}</span>
                        <span className="block truncate text-xs text-ink-subtle">{d.detail}</span>
                      </span>
                      <span className="shrink-0 text-xs text-ink-subtle">{ago(d.at, now)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {data.defaulters.length > 3 && (
              <button type="button" onClick={() => setAllDefaulters(!allDefaulters)} className="mt-2 text-sm font-medium text-brand-500 hover:underline">
                {allDefaulters ? "Show fewer" : `See all ${data.defaulters.length}`}
              </button>
            )}
          </Card>

          <FlaggedCard />
        </div>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Are you sure you want to delete this guideline?"
        description={`“${deleting?.text ?? ""}” is taken off the list members see before they join and in Group info. The other guidelines are renumbered.`}
        confirmLabel="Delete guideline"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const before = c.guidelines;
          set({ guidelines: before.filter((x) => x.id !== deleting.id) });
          toast({ tone: "success", icon: Trash2, title: "Guideline deleted", action: { label: "Undo", onClick: () => set({ guidelines: before }) } });
          setDeleting(null);
        }}
      />
    </div>
  );
}

function GuidelineInput({ value, onChange, onSave, onCancel }: { value: string; onChange: (v: string) => void; onSave: () => void; onCancel: () => void }) {
  return (
    <form
      className="flex items-center gap-2 rounded-lg border border-brand-300 bg-white px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <input
        autoFocus
        value={value}
        maxLength={140}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onCancel()}
        placeholder="Write the guideline"
        aria-label="Guideline"
        className="h-8 flex-1 bg-transparent text-[15px] outline-none"
      />
      <button type="submit" disabled={!value.trim()} className="rounded-md bg-brand-500 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
        Save
      </button>
      <button type="button" onClick={onCancel} className="rounded-md px-2 py-1.5 text-sm text-ink-muted hover:bg-black/5">
        Cancel
      </button>
    </form>
  );
}
