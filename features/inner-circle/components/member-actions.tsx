"use client";

import { Bell, BellOff, Flag, MessageSquare, ShieldCheck, ShieldOff, Star, StarOff, UserMinus, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldLabel } from "@/components/ui/decision-dialog";
import type { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/select";
import { errorMessage } from "@/services/core/api-error";
import { useToastStore } from "@/stores/toast-store";
import {
  useAddStrike,
  useInnerCircleUi,
  useLiftCircleSuspension,
  useMuteMember,
  useNamedRules,
  useRemoveIcMember,
  useRestoreIcMember,
  useSetCircleAdmin,
  useSuspendInCircle,
  useUnmuteMember,
} from "../hooks/use-inner-circle";
import type { IcMember } from "../types";

const icon = (I: typeof Bell) => <I className="size-4" aria-hidden />;
export const firstName = (name: string) => name.split(" ")[0] ?? name;

/** "tomorrow, 10:42 AM" / "today, 4:00 PM" in Lagos time. */
export function untilLabel(iso: string, now: number) {
  const tz = "Africa/Lagos";
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: tz });
  const t = new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  const d = day(new Date(iso).getTime());
  if (d === day(now)) return `today, ${t}`;
  if (d === day(now + 86_400_000)) return `tomorrow, ${t}`;
  return `${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz })}, ${t}`;
}

const SUSPEND_FOR = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "", label: "Until I lift it" },
];

const area = "block w-full resize-none rounded-lg border border-line px-3 py-2.5 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand-500";

/** Circle member actions (profile, message, circle admin, strike, mute, suspend, remove), shared by Members, the chat and the strikes drawer. */
export function useCircleMemberActions() {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const setStrikesFor = useInnerCircleUi((s) => s.setStrikesFor);
  const admin = useSetCircleAdmin();
  const mute = useMuteMember();
  const unmute = useUnmuteMember();
  const suspend = useSuspendInCircle();
  const lift = useLiftCircleSuspension();
  const remove = useRemoveIcMember();
  const restore = useRestoreIcMember();
  const strike = useAddStrike();
  const [suspending, setSuspending] = useState<{ m: IcMember; reason: string; days: string } | null>(null);
  const [removing, setRemoving] = useState<{ list: IcMember[]; reason: string } | null>(null);
  const [striking, setStriking] = useState<{ m: IcMember; ruleId: string; rule: string; excerpt: string; note: string } | null>(null);
  const { data: rules } = useNamedRules(7);
  const published = (rules ?? []).filter((r) => r.published);
  const fail = (title: string) => (e: unknown) => toast({ tone: "error", title, description: errorMessage(e) });

  const doMute = (m: IcMember) =>
    mute.mutate(
      { id: m.id, hours: 24 },
      {
        onSuccess: () =>
          toast({
            tone: "success",
            icon: BellOff,
            title: `${firstName(m.name)} is muted for 24 hours`,
            description: "She can read the circle but can’t post.",
            action: { label: "Undo", onClick: () => unmute.mutate(m.id) },
          }),
        onError: fail("Couldn’t mute her"),
      }
    );

  const doUnmute = (m: IcMember) =>
    unmute.mutate(m.id, { onSuccess: () => toast({ tone: "success", icon: Bell, title: `${firstName(m.name)} can post again` }), onError: fail("Couldn’t unmute her") });

  const askStrike = (m: IcMember, excerpt = "") => setStriking({ m, ruleId: "", rule: "", excerpt, note: "" });

  const items = (m: IcMember, opts: { profile?: boolean } = {}): DropdownMenuItem[] => {
    const suspended = m.status === "suspended";
    return [
      ...(opts.profile === false ? [] : [{ id: "profile", label: "View profile", icon: icon(UserRound), onSelect: () => router.push(`/members/${m.id}`) }]),
      { id: "message", label: "Send message", icon: icon(MessageSquare), onSelect: () => router.push(`/messages?to=member:${m.id}`) },
      {
        id: "admin",
        label: m.circleAdmin ? "Remove circle admin" : "Make circle admin",
        icon: icon(m.circleAdmin ? StarOff : Star),
        onSelect: () =>
          admin.mutate(
            { id: m.id, admin: !m.circleAdmin },
            {
              onSuccess: () =>
                toast({
                  tone: "success",
                  title: m.circleAdmin ? `${firstName(m.name)} is no longer a circle admin` : `${firstName(m.name)} is now a circle admin`,
                  description: m.circleAdmin ? undefined : "She can pin messages, mute and remove members in the circle.",
                }),
              onError: fail("Couldn’t change her role"),
            }
          ),
      },
      { id: "strike", label: "Give a strike", icon: icon(Flag), onSelect: () => askStrike(m) },
      ...(m.strikes > 0 ? [{ id: "strikes", label: `See strikes (${m.strikes})`, icon: icon(Flag), onSelect: () => setStrikesFor(m.id) }] : []),
      m.mutedUntil
        ? { id: "unmute", label: "Unmute now", divider: true, icon: icon(Bell), onSelect: () => doUnmute(m) }
        : { id: "mute", label: "Mute for 24 hours", divider: true, icon: icon(BellOff), onSelect: () => doMute(m) },
      suspended
        ? {
            id: "unsuspend",
            label: "Lift suspension",
            icon: icon(ShieldOff),
            onSelect: () => lift.mutate(m.id, { onSuccess: () => toast({ tone: "success", title: `${firstName(m.name)} is back in the circle` }), onError: fail("Couldn’t lift it") }),
          }
        : { id: "suspend", label: "Suspend member", icon: icon(ShieldCheck), onSelect: () => setSuspending({ m, reason: "", days: "7" }) },
      { id: "remove", label: "Remove from circle", tone: "danger", icon: icon(UserMinus), onSelect: () => setRemoving({ list: [m], reason: "" }) },
    ];
  };

  const strikeReady = striking && (striking.ruleId || striking.rule.trim().length >= 2);

  const dialogs = (
    <>
      <ConfirmDialog
        open={suspending !== null}
        title={`Suspend ${suspending?.m.name ?? "this member"} from the circle?`}
        description="She can’t open the circle chat or join sessions until it ends or you lift it. Her DANG account and membership are not changed."
        confirmLabel="Suspend"
        loading={suspend.isPending}
        confirmDisabled={(suspending?.reason.trim().length ?? 0) < 3}
        onCancel={() => setSuspending(null)}
        onConfirm={() =>
          suspending &&
          suspend.mutate(
            { id: suspending.m.id, reason: suspending.reason, days: suspending.days ? Number(suspending.days) : undefined },
            {
              onSuccess: () => {
                const m = suspending.m;
                toast({ tone: "success", title: `${firstName(m.name)} is suspended`, action: { label: "Undo", onClick: () => lift.mutate(m.id) } });
                setSuspending(null);
              },
              onError: fail("Couldn’t suspend her"),
            }
          )
        }
      >
        {suspending && (
          <div className="space-y-3 text-left">
            <div>
              <FieldLabel htmlFor="ic-suspend-reason">Reason (kept on her record)</FieldLabel>
              <textarea id="ic-suspend-reason" rows={2} maxLength={500} value={suspending.reason} onChange={(e) => setSuspending({ ...suspending, reason: e.target.value })} placeholder="e.g. Repeated self-promotion after warnings" className={area} />
            </div>
            <div>
              <FieldLabel htmlFor="ic-suspend-days">For</FieldLabel>
              <Select id="ic-suspend-days" value={suspending.days} onChange={(e) => setSuspending({ ...suspending, days: e.target.value })} options={SUSPEND_FOR} />
            </div>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={removing !== null}
        title={removing?.list.length === 1 ? `Remove ${removing.list[0]?.name} from the circle?` : `Remove ${removing?.list.length ?? 0} members from the circle?`}
        description="They lose access to the circle chat and sessions and need admin approval to rejoin. Their DANG account and membership plan are not changed."
        confirmLabel="Remove"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          const { list, reason } = removing;
          const done: IcMember[] = [];
          try {
            for (const m of list) {
              await remove.mutateAsync({ id: m.id, reason });
              done.push(m);
            }
            toast({
              tone: "success",
              title: list.length === 1 ? `${list[0]?.name} removed from the circle` : `${list.length} members removed`,
              action: { label: "Undo", onClick: () => done.forEach((m) => restore.mutate(m.id)) },
            });
          } catch (e) {
            fail(done.length ? `Removed ${done.length} of ${list.length}` : "Couldn’t remove member")(e);
          } finally {
            setRemoving(null);
          }
        }}
      >
        {removing && (
          <div className="text-left">
            <FieldLabel htmlFor="ic-remove-reason">Reason (optional)</FieldLabel>
            <textarea id="ic-remove-reason" rows={2} maxLength={500} value={removing.reason} onChange={(e) => setRemoving({ ...removing, reason: e.target.value })} placeholder="e.g. Broke the confidentiality rule" className={area} />
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={striking !== null}
        tone="primary"
        title={`Give ${striking ? firstName(striking.m.name) : "her"} a strike?`}
        description="She is told which rule she broke. The strike ladder decides what happens next (a warning, a mute or removal)."
        confirmLabel="Give strike"
        loading={strike.isPending}
        confirmDisabled={!strikeReady}
        onCancel={() => setStriking(null)}
        onConfirm={() =>
          striking &&
          strike.mutate(
            { id: striking.m.id, strike: { ruleId: striking.ruleId || undefined, rule: striking.rule, excerpt: striking.excerpt, note: striking.note } },
            {
              onSuccess: (res) => {
                toast({ tone: "success", icon: Flag, title: `Strike given to ${firstName(striking.m.name)}`, description: res.summary ?? `${res.active} of ${res.max} strikes` });
                setStriking(null);
              },
              onError: fail("Couldn’t give the strike"),
            }
          )
        }
      >
        {striking && (
          <div className="space-y-3 text-left">
            <div>
              <FieldLabel htmlFor="ic-strike-rule">Rule broken</FieldLabel>
              <Select
                id="ic-strike-rule"
                value={striking.ruleId}
                onChange={(e) => setStriking({ ...striking, ruleId: e.target.value })}
                options={[...published.map((r) => ({ value: r.id, label: r.name })), { value: "", label: "Write the rule…" }]}
              />
              {!striking.ruleId && (
                <input
                  value={striking.rule}
                  maxLength={300}
                  onChange={(e) => setStriking({ ...striking, rule: e.target.value })}
                  placeholder="e.g. No selling or self-promotion"
                  aria-label="Rule broken"
                  className="mt-2 h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand-500"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="ic-strike-excerpt">What she wrote (optional, staff only)</FieldLabel>
              <textarea id="ic-strike-excerpt" rows={2} maxLength={2000} value={striking.excerpt} onChange={(e) => setStriking({ ...striking, excerpt: e.target.value })} className={area} />
            </div>
            <div>
              <FieldLabel htmlFor="ic-strike-note">Note to her (optional)</FieldLabel>
              <textarea id="ic-strike-note" rows={2} maxLength={1000} value={striking.note} onChange={(e) => setStriking({ ...striking, note: e.target.value })} placeholder="Promos belong in Dang Lifestyle. Happy to help you post there!" className={area} />
            </div>
          </div>
        )}
      </ConfirmDialog>
    </>
  );

  return { items, dialogs, mute: doMute, askStrike, askRemove: (list: IcMember[]) => setRemoving({ list, reason: "" }) };
}
