"use client";

import { Camera, Check, Lock, ShieldCheck, Users, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { createId } from "@/lib/id";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import { useCircleChat, useCircleSettings, useInnerCircleUi, useUpdateCircleSettings } from "../hooks/use-inner-circle";
import type { CirclePrivacy, CircleSettings } from "../types";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line p-5">
      <h3 className="text-[17px] font-medium text-ink">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const PRIVACY: { value: CirclePrivacy; title: string; hint: string; Icon: typeof Lock }[] = [
  { value: "private", title: "Private — approval required", hint: "Members request to join; admins approve", Icon: Lock },
  { value: "invite", title: "Invite only", hint: "Hidden from search; join by invite link", Icon: ShieldCheck },
];

/** Only the fields that changed, so a save doesn't rewrite the rules nobody touched. */
const changes = (a: CircleSettings, b: CircleSettings): Partial<CircleSettings> =>
  Object.fromEntries(Object.entries(b).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(a[k as keyof CircleSettings])));

/** Inner Circle settings drawer, opened from the chat header gear and the Chats menu. */
export function CircleSettingsDrawer() {
  const open = useInnerCircleUi((s) => s.settingsOpen);
  const setOpen = useInnerCircleUi((s) => s.setSettingsOpen);
  const { data } = useCircleSettings();
  return (
    <Dialog open={open} onClose={() => setOpen(false)} label="Circle settings" placement="right" className="w-full max-w-[640px]">
      {open && (data ? <Body key={JSON.stringify(data)} initial={data} onClose={() => setOpen(false)} /> : <Skeleton className="m-6 h-96" />)}
    </Dialog>
  );
}

function Body({ initial, onClose }: { initial: CircleSettings; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const save = useUpdateCircleSettings();
  const { summary: chat } = useCircleChat();
  const [d, setD] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<CircleSettings>) => setD((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(d) !== JSON.stringify(initial);

  const addGuideline = () => {
    const text = draft.trim();
    if (text) set({ guidelines: [...d.guidelines, { id: createId(), text }] });
    setDraft("");
    setAdding(false);
  };

  const perms: { label: string; on: boolean; change: (on: boolean) => void }[] = [
    { label: "Members can send photos, docs & links", on: d.canSendMedia, change: (canSendMedia) => set({ canSendMedia }) },
    { label: "Members can start audio rooms", on: d.canStartAudio, change: (canStartAudio) => set({ canStartAudio }) },
    { label: "Members can invite others", on: d.canInvite, change: (canInvite) => set({ canInvite }) },
    { label: "Show member list to members", on: d.showMemberList, change: (showMemberList) => set({ showMemberList }) },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line px-7 py-6">
        <div>
          <h2 className="font-heading text-2xl font-medium">Circle settings</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            {initial.name} · {chat?.people ?? "…"} members
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-7 py-6">
        <Section title="Circle profile">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-50 text-brand-500">
              {d.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.photoUrl} alt="" className="size-full object-cover" />
              ) : (
                <Users className="size-7" aria-hidden />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <label className="sr-only" htmlFor="circle-name">
                Circle name
              </label>
              <input
                id="circle-name"
                value={d.name}
                maxLength={40}
                onChange={(e) => set({ name: e.target.value })}
                className="w-full rounded-md px-1 py-0.5 text-[17px] font-medium text-ink outline-none hover:bg-surface-page focus:bg-surface-page"
              />
              <label className="sr-only" htmlFor="circle-tagline">
                Tagline
              </label>
              <input
                id="circle-tagline"
                value={d.tagline}
                maxLength={80}
                placeholder="Add a short tagline"
                onChange={(e) => set({ tagline: e.target.value })}
                className="w-full rounded-md px-1 py-0.5 text-sm text-ink-muted outline-none hover:bg-surface-page focus:bg-surface-page"
              />
            </div>
            <Button variant="outline-brand" leftIcon={<Camera className="size-4" aria-hidden />} onClick={() => photoRef.current?.click()}>
              Change photo
            </Button>
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > 5 * 1024 * 1024) return toast({ tone: "error", title: "That photo is too big", description: "Pick one under 5 MB." });
                const r = new FileReader();
                r.onload = () => set({ photoUrl: String(r.result) });
                r.readAsDataURL(f);
              }}
            />
          </div>
        </Section>

        <Section title="Privacy & access">
          <div role="radiogroup" aria-label="Privacy" className="space-y-3">
            {PRIVACY.map((p) => {
              const on = d.privacy === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set({ privacy: p.value })}
                  className={cn("flex w-full items-center gap-4 rounded-xl border px-4 py-3.5 text-left transition-colors", on ? "border-brand-500 bg-brand-50/70" : "border-line hover:bg-surface-page")}
                >
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", on ? "border-brand-500" : "border-line")}>
                    {on && <span className="size-2.5 rounded-full bg-brand-500" />}
                  </span>
                  <p.Icon className="size-5 shrink-0 text-ink-muted" aria-hidden />
                  <span>
                    <span className="block text-[15px] font-medium text-ink">{p.title}</span>
                    <span className="block text-sm text-ink-muted">{p.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Member permissions">
          <ul className="space-y-4">
            {perms.map((p) => (
              <li key={p.label}>
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <span className="text-[15px] text-ink">{p.label}</span>
                  <Switch checked={p.on} onChange={(e) => p.change(e.target.checked)} />
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-subtle">The Rules tab has the finer controls (links and media separately, who can start audio rooms).</p>
        </Section>

        <Section title="Circle guidelines">
          <ul className="space-y-2.5">
            {d.guidelines.map((g) => (
              <li key={g.id} className="group flex items-start gap-3 text-[15px] text-ink">
                <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden />
                <span className="flex-1">{g.text}</span>
                <button
                  type="button"
                  onClick={() => set({ guidelines: d.guidelines.filter((x) => x.id !== g.id) })}
                  aria-label={`Remove “${g.text}”`}
                  className="rounded p-0.5 text-ink-subtle opacity-0 hover:text-danger focus:opacity-100 group-hover:opacity-100"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {adding ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addGuideline();
              }}
            >
              <input
                autoFocus
                value={draft}
                maxLength={140}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
                placeholder="e.g. Celebrate each other’s wins out loud."
                aria-label="New guideline"
                className="h-10 flex-1 rounded-lg border border-line px-3 text-sm focus:border-brand-500 focus:outline-none"
              />
              <Button type="submit" disabled={!draft.trim()}>
                Add
              </Button>
            </form>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="mt-3 text-[15px] font-medium text-brand-500 hover:underline">
              + Add guideline
            </button>
          )}
        </Section>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-7 py-5">
        <Button variant="outline" size="lg" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="dark"
          size="lg"
          disabled={!dirty}
          loading={save.isPending}
          onClick={() =>
            save.mutate(changes(initial, d), {
              onSuccess: () => {
                toast({ tone: "success", title: "Circle settings saved", description: "Members see the changes straight away." });
                onClose();
              },
              onError: (e) => toast({ tone: "error", title: "Couldn’t save", description: errorMessage(e) }),
            })
          }
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}
