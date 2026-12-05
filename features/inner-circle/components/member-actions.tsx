"use client";

import { BellOff, Bell, MessageSquare, ShieldCheck, ShieldOff, Star, StarOff, UserMinus, UserRound, Flag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useToastStore } from "@/stores/toast-store";
import {
  useInnerCircleUi,
  useMuteMember,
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

/** Circle member actions (profile, private message, circle admin, mute, suspend, remove), shared by Members and the chat. */
export function useCircleMemberActions() {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const setStrikesFor = useInnerCircleUi((s) => s.setStrikesFor);
  const admin = useSetCircleAdmin();
  const mute = useMuteMember();
  const unmute = useUnmuteMember();
  const suspend = useSuspendInCircle();
  const remove = useRemoveIcMember();
  const restore = useRestoreIcMember();
  const [suspending, setSuspending] = useState<IcMember | null>(null);
  const [removing, setRemoving] = useState<IcMember[] | null>(null);
  const fail = (title: string) => () => toast({ tone: "error", title, description: "Please try again." });

  const doMute = (m: IcMember) =>
    mute.mutate(m.id, {
      onSuccess: () =>
        toast({
          tone: "success",
          icon: BellOff,
          title: `${firstName(m.name)} is muted for 24 hours`,
          description: "She can read the circle but can’t post.",
          action: { label: "Undo", onClick: () => unmute.mutate(m.id) },
        }),
      onError: fail("Couldn’t mute her"),
    });

  const doUnmute = (m: IcMember) =>
    unmute.mutate(m.id, { onSuccess: () => toast({ tone: "success", icon: Bell, title: `${firstName(m.name)} can post again` }), onError: fail("Couldn’t unmute her") });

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
      ...(m.strikes > 0 ? [{ id: "strikes", label: `See strikes (${m.strikes})`, icon: icon(Flag), onSelect: () => setStrikesFor(m.id) }] : []),
      m.mutedUntil
        ? { id: "unmute", label: "Unmute now", divider: true, icon: icon(Bell), onSelect: () => doUnmute(m) }
        : { id: "mute", label: "Mute for 24 hours", divider: true, icon: icon(BellOff), onSelect: () => doMute(m) },
      suspended
        ? {
            id: "unsuspend",
            label: "Lift suspension",
            icon: icon(ShieldOff),
            onSelect: () =>
              suspend.mutate({ id: m.id, suspended: false }, { onSuccess: () => toast({ tone: "success", title: `${firstName(m.name)} is back in the circle` }), onError: fail("Couldn’t lift it") }),
          }
        : { id: "suspend", label: "Suspend member", icon: icon(ShieldCheck), onSelect: () => setSuspending(m) },
      { id: "remove", label: "Remove from circle", tone: "danger", icon: icon(UserMinus), onSelect: () => setRemoving([m]) },
    ];
  };

  const dialogs = (
    <>
      <ConfirmDialog
        open={suspending !== null}
        title={`Suspend ${suspending?.name ?? "this member"} from the circle?`}
        description="She can’t open the circle chat or join sessions until you lift it. Her DANG account and membership are not changed."
        confirmLabel="Suspend"
        loading={suspend.isPending}
        onCancel={() => setSuspending(null)}
        onConfirm={() =>
          suspending &&
          suspend.mutate(
            { id: suspending.id, suspended: true },
            {
              onSuccess: () => {
                toast({ tone: "success", title: `${firstName(suspending.name)} is suspended`, action: { label: "Undo", onClick: () => suspend.mutate({ id: suspending.id, suspended: false }) } });
                setSuspending(null);
              },
              onError: fail("Couldn’t suspend her"),
            }
          )
        }
      />
      <ConfirmDialog
        open={removing !== null}
        title={removing?.length === 1 ? `Remove ${removing[0]?.name} from the circle?` : `Remove ${removing?.length ?? 0} members from the circle?`}
        description="They lose access to the circle chat and sessions and need admin approval to rejoin. Their DANG account and membership plan are not changed."
        confirmLabel="Remove"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          const list = removing;
          try {
            for (const m of list) await remove.mutateAsync(m.id);
            toast({
              tone: "success",
              title: list.length === 1 ? `${list[0]?.name} removed from the circle` : `${list.length} members removed`,
              action: { label: "Undo", onClick: () => list.forEach((m) => restore.mutate(m.id)) },
            });
          } catch {
            toast({ tone: "error", title: "Couldn’t remove member", description: "Please try again." });
          } finally {
            setRemoving(null);
          }
        }}
      />
    </>
  );

  return { items, dialogs, mute: doMute, askRemove: setRemoving };
}
