"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, Eye, EyeOff, Flag, MoreHorizontal, Pencil, ScrollText, Trash2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldLabel } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import {
  icKeys,
  useAddNamedRule,
  useChatFlags,
  useDeleteNamedRule,
  useInnerCircleUi,
  useNamedRules,
  usePublishNamedRule,
  useReorderNamedRules,
  useReviewFlag,
  useUpdateNamedRule,
} from "../hooks/use-inner-circle";
import type { ChatFlag, FlagCheck, NamedRule, NamedRuleAction, NamedRuleInput, NamedRuleType } from "../types";
import { useCircleMemberActions } from "./member-actions";

const TYPE_LABEL: Record<NamedRuleType, string> = { guideline: "Guideline", posting_limit: "Posting limit", word_filter: "Word filter", media_rule: "Media rule" };
const ACTION_LABEL: Record<NamedRuleAction, string> = { block_and_warn: "Block and warn her", block_quietly: "Block quietly", post_and_flag: "Post it, flag for admins" };
const CHECK_LABEL: Record<FlagCheck, string> = { link: "Link", media: "Media", voice_note: "Voice note", blocked_phrase: "Blocked phrase", repeated: "Repeated message" };

const input = "h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand-500";
const area = "block w-full resize-none rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-500";

const EMPTY: NamedRuleInput = {
  name: "",
  type: "word_filter",
  memberText: "",
  phrases: [],
  action: "block_and_warn",
  countsAsStrike: true,
  showToMembers: true,
  notifyAdmins: false,
};

function activityLine(r: NamedRule) {
  const a = r.activity;
  const parts = [
    a.blocked && `${a.blocked} blocked`,
    a.flagged && `${a.flagged} flagged`,
    a.warned && `${a.warned} warned`,
    a.muted && `${a.muted} muted`,
    a.removed && `${a.removed} removed`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "No activity";
}

/** Named circle rules: drafts and published, with what each one caught. */
export function NamedRulesCard() {
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const [days, setDays] = useState<7 | 30>(7);
  const { data, isPending, error } = useNamedRules(days);
  const publish = usePublishNamedRule();
  const del = useDeleteNamedRule();
  const reorder = useReorderNamedRules();
  const [editing, setEditing] = useState<NamedRule | "new" | null>(null);
  const [deleting, setDeleting] = useState<NamedRule | null>(null);
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e) });

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start gap-4 border-b border-line pb-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
          <ScrollText className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-medium text-ink">Named rules</h2>
          <p className="text-sm text-ink-muted">Rules you can cite in a strike. Drafts aren’t enforced until published.</p>
        </div>
        <div role="radiogroup" aria-label="Activity window" className="inline-flex rounded-lg border border-line p-0.5 text-xs">
          {([7, 30] as const).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} className={cn("rounded-md px-2.5 py-1", days === d ? "bg-brand-500 text-white" : "text-ink-muted")}>
              {d} days
            </button>
          ))}
        </div>
      </div>

      <div className="pt-5">
        {isPending ? (
          <Skeleton className="h-32" />
        ) : error ? (
          <p className="text-sm text-danger">{errorMessage(error)}</p>
        ) : data.length === 0 ? (
          <p className="text-sm text-ink-muted">No named rules yet.</p>
        ) : (
          <SortableList
            className="space-y-2.5"
            items={data}
            onReorder={(list) => {
              qc.setQueryData(icKeys.named(days), list);
              reorder.mutate(
                list.map((r) => r.id),
                { onError: fail("Couldn’t save the order") }
              );
            }}
            renderItem={(r, handle) => (
              <div className="flex items-center gap-3 rounded-lg bg-surface-page px-3 py-3">
                {handle}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-medium text-ink">{r.name}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[11px] text-ink-muted">{TYPE_LABEL[r.type]}</span>
                    {!r.published && <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-medium text-white">Draft</span>}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-subtle">
                    {activityLine(r)} · last {days} days
                  </span>
                </span>
                <DropdownMenu
                  label={`Actions for ${r.name}`}
                  width={200}
                  triggerClassName="rounded-md p-1 text-ink hover:bg-black/5"
                  trigger={<MoreHorizontal className="size-4" aria-hidden />}
                  items={[
                    { id: "edit", label: "Edit rule", icon: <Pencil className="size-4" aria-hidden />, onSelect: () => setEditing(r) },
                    {
                      id: "pub",
                      label: r.published ? "Move back to draft" : "Publish rule",
                      icon: r.published ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />,
                      onSelect: () =>
                        publish.mutate(
                          { id: r.id, published: !r.published },
                          {
                            onSuccess: () => toast({ tone: "success", title: r.published ? `“${r.name}” is a draft again` : `“${r.name}” is published`, description: r.published ? "It isn’t enforced any more." : undefined }),
                            onError: fail("Couldn’t change it"),
                          }
                        ),
                    },
                    { id: "delete", label: "Delete rule", tone: "danger", divider: true, icon: <Trash2 className="size-4" aria-hidden />, onSelect: () => setDeleting(r) },
                  ]}
                />
              </div>
            )}
          />
        )}
        <button type="button" onClick={() => setEditing("new")} className="mt-4 text-[15px] font-medium text-brand-500 hover:underline">
          + New rule
        </button>
      </div>

      <RuleEditor rule={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.name ?? ""}”?`}
        description="It stops being enforced. Strikes and flags that cite it are kept."
        confirmLabel="Delete rule"
        loading={del.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast({ tone: "success", icon: Trash2, title: "Rule deleted" });
              setDeleting(null);
            },
            onError: fail("Couldn’t delete it"),
          })
        }
      />
    </Card>
  );
}

function RuleEditor({ rule, onClose }: { rule: NamedRule | "new" | null; onClose: () => void }) {
  return (
    <Dialog open={rule !== null} onClose={onClose} label={rule === "new" ? "New rule" : "Edit rule"} placement="right" className="w-full max-w-[560px]">
      {rule !== null && <EditorBody key={rule === "new" ? "new" : rule.id} rule={rule === "new" ? null : rule} onClose={onClose} />}
    </Dialog>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-ink-subtle">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function EditorBody({ rule, onClose }: { rule: NamedRule | null; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const add = useAddNamedRule();
  const update = useUpdateNamedRule();
  const [v, setV] = useState<NamedRuleInput>(rule ? { ...rule } : EMPTY);
  const [phrases, setPhrases] = useState((rule?.phrases ?? []).join("\n"));
  const set = (p: Partial<NamedRuleInput>) => setV((x) => ({ ...x, ...p }));
  const ready = v.name.trim().length >= 2 && v.memberText.trim().length >= 2;
  const body = (): NamedRuleInput => ({ ...v, phrases: phrases.split(/[\n,]/).map((p) => p.trim()).filter(Boolean) });
  const done = (title: string) => () => {
    toast({ tone: "success", title });
    onClose();
  };
  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t save the rule", description: errorMessage(e) });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-5">
        <h2 className="font-heading text-xl font-medium">{rule ? "Edit rule" : "New rule"}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
        <div>
          <FieldLabel htmlFor="nr-name">Name</FieldLabel>
          <input id="nr-name" className={input} maxLength={80} value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. No selling or self-promotion" />
        </div>
        <div>
          <FieldLabel htmlFor="nr-type">Type</FieldLabel>
          <Select id="nr-type" value={v.type} onChange={(e) => set({ type: e.target.value as NamedRuleType })} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} />
        </div>
        <div>
          <FieldLabel htmlFor="nr-text">What members are told</FieldLabel>
          <textarea id="nr-text" rows={3} maxLength={500} className={area} value={v.memberText} onChange={(e) => set({ memberText: e.target.value })} placeholder="Promos belong in Dang Lifestyle, not the circle." />
        </div>
        {v.type === "word_filter" && (
          <div>
            <FieldLabel htmlFor="nr-phrases">Words and phrases (one per line)</FieldLabel>
            <textarea id="nr-phrases" rows={4} className={area} value={phrases} onChange={(e) => setPhrases(e.target.value)} placeholder={"dm me for price\nlink in bio"} />
          </div>
        )}
        <div>
          <FieldLabel htmlFor="nr-action">When it’s broken</FieldLabel>
          <Select id="nr-action" value={v.action} onChange={(e) => set({ action: e.target.value as NamedRuleAction })} options={Object.entries(ACTION_LABEL).map(([value, label]) => ({ value, label }))} />
        </div>
        <div className="space-y-4 rounded-xl border border-line p-4">
          <Row label="Counts as a strike" hint="Moves her up the strike ladder.">
            <Switch checked={v.countsAsStrike} onChange={(e) => set({ countsAsStrike: e.target.checked })} />
          </Row>
          <Row label="Show to members" hint="Listed with the circle guidelines.">
            <Switch checked={v.showToMembers} onChange={(e) => set({ showToMembers: e.target.checked })} />
          </Row>
          <Row label="Notify admins">
            <Switch checked={v.notifyAdmins} onChange={(e) => set({ notifyAdmins: e.target.checked })} />
          </Row>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-5">
        {rule ? (
          <Button variant="dark" disabled={!ready} loading={update.isPending} onClick={() => update.mutate({ id: rule.id, rule: body() }, { onSuccess: done("Rule saved"), onError: fail })}>
            Save rule
          </Button>
        ) : (
          <>
            <Button variant="outline" disabled={!ready} loading={add.isPending && add.variables?.publish === false} onClick={() => add.mutate({ rule: body(), publish: false }, { onSuccess: done("Saved as a draft"), onError: fail })}>
              Save as draft
            </Button>
            <Button variant="dark" disabled={!ready} loading={add.isPending && add.variables?.publish === true} onClick={() => add.mutate({ rule: body(), publish: true }, { onSuccess: done("Rule published"), onError: fail })}>
              Publish rule
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Messages the circle rules blocked or flagged that nobody has reviewed yet. */
export function FlaggedCard() {
  const toast = useToastStore((s) => s.push);
  const [showReviewed, setShowReviewed] = useState(false);
  const { data, isPending, error } = useChatFlags({ reviewed: showReviewed });
  const review = useReviewFlag();
  const openStrikes = useInnerCircleUi((s) => s.setStrikesFor);
  const actions = useCircleMemberActions();
  const items = data?.items ?? [];

  const strike = (f: ChatFlag) =>
    actions.askStrike(
      { id: f.author.id, memberId: "", name: f.author.name, username: "", joinedAt: "", engagement: 0, status: "active", circleAdmin: false, strikes: 0 },
      f.body
    );

  return (
    <Card id="flagged" className="scroll-mt-24 p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-medium text-ink">Caught by the rules</h2>
        <button type="button" onClick={() => setShowReviewed((x) => !x)} className="text-xs text-brand-500 hover:underline">
          {showReviewed ? "Show waiting" : "Show reviewed"}
        </button>
      </div>
      <p className="mt-1 text-xs text-ink-subtle">Blocked = never posted. Flagged = posted, waiting for a look.</p>
      {isPending ? (
        <Skeleton className="mt-4 h-24" />
      ) : error ? (
        <p className="mt-4 text-sm text-danger">{errorMessage(error)}</p>
      ) : items.length === 0 ? (
        <p className="mt-5 flex items-center gap-2 text-sm text-ink-muted">
          <Check className="size-4 text-success" aria-hidden /> {showReviewed ? "Nothing reviewed yet." : "Nothing waiting for review."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((f) => (
            <li key={f.id} className="rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={cn("rounded px-1.5 py-0.5 font-medium", f.outcome === "blocked" ? "bg-danger-soft text-danger" : "bg-warning-soft text-[#b7791f]")}>
                  {f.outcome === "blocked" ? "Blocked" : "Flagged"}
                </span>
                <span className="text-ink-muted">{CHECK_LABEL[f.check]}{f.matched ? `: “${f.matched}”` : ""}</span>
              </div>
              <button type="button" onClick={() => f.author.id && openStrikes(f.author.id)} className="mt-2 text-sm font-medium text-ink hover:text-brand-500">
                {f.author.name}
              </button>
              {f.body && <p className="mt-1 line-clamp-3 text-sm text-ink-muted">“{f.body}”</p>}
              {!f.reviewed && (
                <div className="mt-2.5 flex gap-3 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => review.mutate(f.id, { onSuccess: () => toast({ tone: "success", title: "Marked as reviewed" }), onError: (e) => toast({ tone: "error", title: "Couldn’t mark it", description: errorMessage(e) }) })}
                    className="text-brand-500 hover:underline"
                  >
                    Mark reviewed
                  </button>
                  {f.author.id && (
                    <button type="button" onClick={() => strike(f)} className="inline-flex items-center gap-1 text-danger hover:underline">
                      <Flag className="size-3" aria-hidden /> Give a strike
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {actions.dialogs}
    </Card>
  );
}
