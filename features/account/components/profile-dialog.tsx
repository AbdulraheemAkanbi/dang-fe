"use client";

import {
  AtSign,
  CircleAlert,
  Clock,
  FileText,
  Flag,
  Inbox as InboxIcon,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  UserCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { TwoFactorDisable, TwoFactorSetup } from "@/features/auth/components/two-factor";
import { useAdminLogout, useChangePasswordAndSignOut, useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { canUseMfa, errorMessage } from "@/services";
import { useUiStore } from "@/stores/ui-store";
import { ACCOUNT_TIMEZONES } from "../data/mock";
import {
  useAccount,
  useAccountSummary,
  useInbox,
  useRequestEmailChange,
  useMarkInboxRead,
  useSignOutOthers,
  useUpdateAccount,
  useUrgent,
} from "../hooks/use-account";
import type { Account, InboxFilter, InboxIcon as InboxIconName, InboxItem, UrgentKind } from "../types";

const TZ = "Africa/Lagos";
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });

/** "12 min ago", "2 hrs ago", "Today, 6:00 AM", "Yesterday", "3 Nov". */
function when(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  const min = Math.max(0, Math.round((now - t) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 180) return `${Math.floor(min / 60)} ${min < 120 ? "hr" : "hrs"} ago`;
  if (dayKey(t) === dayKey(now)) return `Today, ${new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ })}`;
  if (dayKey(t) === dayKey(now - 86_400_000)) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
}


/** The avatar menu: My account, Inbox, Urgent and Log out, in one dialog. */
export function ProfileDialog() {
  const panel = useUiStore((s) => s.profilePanel);
  const open = useUiStore((s) => s.openProfile);
  const close = useUiStore((s) => s.closeProfile);
  const { data: me } = useAccount();
  const { data: summary } = useAccountSummary();

  return (
    <Dialog open={panel !== null} onClose={close} label="Your profile" placement="center" className="max-w-[880px]">
      <div className="flex h-[min(600px,calc(100dvh-4rem))] flex-col sm:flex-row">
        <aside className="flex shrink-0 flex-col border-b border-line p-4 sm:w-[240px] sm:border-b-0 sm:border-r">
          {me ? (
            <div className="px-1 pt-1">
              <div className="flex items-center gap-3">
                <Avatar name={me.name} src={me.avatarUrl} className="size-11" online />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{me.name}</p>
                  <p className="truncate text-xs text-ink-subtle">{me.email}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-brand-500">{me.role}</span>
                <button type="button" onClick={() => open("account")} className="flex items-center gap-1.5 text-xs text-ink-subtle hover:text-ink">
                  <span className="size-1.5 rounded-full bg-success" aria-hidden />
                  {me.devices.length} {me.devices.length === 1 ? "device" : "devices"}
                </button>
              </div>
            </div>
          ) : (
            <Skeleton className="h-20 w-full" />
          )}

          <nav aria-label="Profile" className="mt-5 flex gap-1 overflow-x-auto sm:flex-col">
            <RailItem icon={User} label="My account" active={panel === "account"} onClick={() => open("account")} />
            <RailItem icon={InboxIcon} label="Inbox" active={panel === "inbox"} onClick={() => open("inbox")} count={summary?.unread} />
            <RailItem icon={CircleAlert} label="Urgent" active={panel === "urgent"} onClick={() => open("urgent")} count={summary?.urgent} danger />
          </nav>

          <button
            type="button"
            onClick={() => open("logout")}
            className={cn(
              "mt-4 flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-danger hover:bg-danger-soft sm:mt-auto",
              panel === "logout" && "border border-danger/40 bg-danger-soft"
            )}
          >
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          {panel === "account" && <AccountPanel onClose={close} />}
          {panel === "inbox" && <InboxPanel onClose={close} />}
          {panel === "urgent" && <UrgentPanel onClose={close} />}
          {panel === "logout" && <LogoutPanel onClose={close} onStay={() => open("account")} />}
        </section>
      </div>
    </Dialog>
  );
}

function RailItem({ icon: Icon, label, active, onClick, count, danger }: { icon: LucideIcon; label: string; active: boolean; onClick: () => void; count?: number; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors sm:w-full",
        active ? "bg-brand-50 font-medium text-brand-500" : "text-ink hover:bg-surface-page"
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
      {count ? (
        <span className={cn("ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold text-white", danger ? "bg-danger" : "bg-brand-500")}>
          {count}
        </span>
      ) : null}
    </button>
  );
}

function PanelHeader({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-5">
      <h2 className="text-base font-medium text-ink">{title}</h2>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-ink-muted hover:bg-black/5">
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </header>
  );
}

const SectionLabel = ({ children }: { children: ReactNode }) => <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">{children}</p>;

/* ---------------- My account ---------------- */

function AccountPanel({ onClose }: { onClose: () => void }) {
  const { data: me } = useAccount();
  return (
    <>
      <PanelHeader title="My account" onClose={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{me ? <AccountForm key={`${me.name}|${me.email}`} me={me} /> : <Skeleton className="h-80 w-full" />}</div>
    </>
  );
}

function AccountForm({ me }: { me: Account }) {
  const toast = useToastStore((s) => s.push);
  const update = useUpdateAccount();
  const signOutOthers = useSignOutOthers();
  const [name, setName] = useState(me.name);
  const [email, setEmail] = useState(me.email);
  const [changing, setChanging] = useState(false);
  const others = me.devices.filter((d) => !d.current);

  // A new email needs the password, then only changes once the link sent to it is opened.
  const [confirmingEmail, setConfirmingEmail] = useState(false);

  /** Text fields save on blur or Enter, like Settings › General. Esc puts the old value back. */
  const save = (field: "name" | "email", value: string) => {
    if (value.trim() === me[field]) return;
    if (field === "email") {
      if (/^\S+@\S+\.\S+$/.test(value.trim())) setConfirmingEmail(true);
      return;
    }
    if (value.trim().length < 2) {
      setName(me.name);
      return;
    }
    update.mutate(
      { name: value },
      {
        onSuccess: () => toast({ tone: "success", title: "Name saved" }),
        onError: (e) => {
          toast({ tone: "error", title: "Couldn’t save that", description: e instanceof Error ? e.message : "Please try again." });
          setName(me.name);
        },
      }
    );
  };
  const keys = (reset: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
    if (e.key === "Escape") {
      // Esc reverts the field instead of closing the dialog.
      e.stopPropagation();
      e.preventDefault();
      reset();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <SectionLabel>Your details</SectionLabel>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2 text-[13px] font-medium text-ink">
            Full name
            <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => save("name", name)} onKeyDown={keys(() => setName(me.name))} autoComplete="name" />
          </label>
          <label className="flex flex-col gap-2 text-[13px] font-medium text-ink">
            Email
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => save("email", email)} onKeyDown={keys(() => setEmail(me.email))} autoComplete="email" readOnly={confirmingEmail} />
          </label>
          {confirmingEmail && (
            <EmailChangeForm
              email={email.trim()}
              onDone={() => {
                setConfirmingEmail(false);
                // The address only changes once the link is opened, so show the current one until then.
                setEmail(me.email);
              }}
            />
          )}
          <div className="flex flex-col gap-2 text-[13px] font-medium text-ink">
            Role
            <div title="Only the owner can change roles" className="flex h-11 items-center justify-between rounded-lg border border-line bg-surface-page px-3 text-sm font-normal text-ink">
              {me.role}
              <Lock className="size-3.5 text-ink-subtle" aria-label="Only the owner can change roles" />
            </div>
          </div>
          <div className="flex flex-col gap-2 text-[13px] font-medium text-ink">
            Time zone
            <OptionPicker
              label="Time zone"
              value={me.timezone}
              onChange={(timezone) =>
                update.mutate(
                  { timezone },
                  { onSuccess: () => toast({ tone: "success", title: "Time zone saved", description: "Times across the admin now show in it." }) }
                )
              }
              trigger={ACCOUNT_TIMEZONES.find((z) => z.value === me.timezone)?.label ?? me.timezone}
              className="h-11 w-full font-normal"
              menuClassName="w-[280px]"
              options={ACCOUNT_TIMEZONES.map((z) => ({ value: z.value, label: z.label }))}
            />
          </div>
        </div>
      </div>

      <div>
        <SectionLabel>Security</SectionLabel>
        <div className="mt-3 divide-y divide-line rounded-xl border border-line">
          <SecurityRow
            icon={Lock}
            title="Password"
            detail={`Last changed ${daysSince(me.passwordChangedAt, me.now)}`}
            action={
              !changing && (
                <Button variant="outline" size="sm" onClick={() => setChanging(true)}>
                  Change
                </Button>
              )
            }
          >
            {changing && <PasswordForm onDone={() => setChanging(false)} />}
          </SecurityRow>
          <TwoFactorRow />
          <SecurityRow
            icon={Smartphone}
            title={`Signed in on ${me.devices.length} ${me.devices.length === 1 ? "device" : "devices"}`}
            detail={me.devices.map((d) => `${d.name} · ${d.place}, ${d.current ? "now" : when(d.lastSeenAt ?? "", me.now).toLowerCase()}`).join(". ")}
            action={
              others.length > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  loading={signOutOthers.isPending}
                  onClick={() =>
                    signOutOthers.mutate(undefined, {
                      onSuccess: (n) => toast({ tone: "success", title: `Signed out of ${n} other ${n === 1 ? "device" : "devices"}`, description: "You’re still signed in here." }),
                    })
                  }
                >
                  Sign out everywhere else
                </Button>
              ) : (
                <span className="text-xs text-ink-subtle">Only this one</span>
              )
            }
          />
        </div>
      </div>
    </div>
  );
}

/** Two-factor from the signed-in admin (`GET /admin/auth/me`), set up and turned off inline. */
function TwoFactorRow() {
  const admin = useCurrentAdmin().data;
  const [mode, setMode] = useState<"setup" | "disable" | null>(null);
  const on = admin?.twoFactorEnabled ?? false;
  const allowed = canUseMfa(admin?.role);
  return (
    <SecurityRow
      icon={ShieldCheck}
      tone={on ? "success" : "neutral"}
      title="Two factor"
      detail={
        on
          ? "On, via authenticator app. Asked at sign-in and before unmasking."
          : allowed
            ? "Off. Adds a code from an authenticator app at sign-in."
            : "Not available for your role"
      }
      action={
        mode ? null : on ? (
          <Button variant="outline" size="sm" onClick={() => setMode("disable")}>
            Turn off
          </Button>
        ) : allowed ? (
          <Button size="sm" onClick={() => setMode("setup")}>
            Set up
          </Button>
        ) : (
          <span className="rounded-md bg-surface-page px-2 py-0.5 text-[11px] font-semibold text-ink-subtle">OFF</span>
        )
      }
    >
      {mode === "setup" && <TwoFactorSetup onDone={() => setMode(null)} />}
      {mode === "disable" && <TwoFactorDisable onDone={() => setMode(null)} />}
    </SecurityRow>
  );
}

function daysSince(iso: string, now: number) {
  const d = Math.round((now - Date.parse(iso)) / 86_400_000);
  if (d <= 0) return "today";
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function SecurityRow({ icon: Icon, title, detail, action, tone = "neutral", children }: { icon: LucideIcon; title: string; detail: string; action?: ReactNode; tone?: "neutral" | "success"; children?: ReactNode }) {
  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone === "success" ? "bg-success-soft text-success" : "bg-surface-page text-ink-muted")}>
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{title}</p>
          <p className="text-xs text-ink-subtle">{detail}</p>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
      {children}
    </div>
  );
}

function EmailChangeForm({ email, onDone }: { email: string; onDone: (sent: boolean) => void }) {
  const toast = useToastStore((s) => s.push);
  const request = useRequestEmailChange();
  const [password, setPassword] = useState("");
  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-line bg-surface-page p-3 sm:col-span-2"
      onSubmit={(e) => {
        e.preventDefault();
        request.mutate(
          { email, password },
          {
            onSuccess: () => {
              toast({ tone: "success", title: "Check the new inbox", description: `We sent a link to ${email}. Your email changes once you open it.` });
              onDone(true);
            },
          }
        );
      }}
    >
      <p className="text-xs font-normal leading-5 text-ink-muted">
        Enter your password to change your email to <span className="font-medium text-ink">{email}</span>. We’ll send a confirmation link there.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="password"
          aria-label="Current password"
          placeholder="Current password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          invalid={request.isError}
          className="min-w-0 flex-1"
          autoFocus
        />
        <Button type="button" variant="outline" size="sm" onClick={() => onDone(false)}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={request.isPending} disabled={!password}>
          Send link
        </Button>
      </div>
      {request.isError && <p className="text-xs text-danger">{errorMessage(request.error)}</p>}
    </form>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const toast = useToastStore((s) => s.push);
  // The API signs the account out everywhere after a change, this device included.
  const change = useChangePasswordAndSignOut();
  const router = useRouter();
  const closeProfile = useUiStore((st) => st.closeProfile);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && confirm !== next;
  return (
    <form
      className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        change.mutate(
          { currentPassword: current, newPassword: next },
          {
            onSuccess: () => {
              closeProfile();
              router.replace("/sign-in?changed=1");
            },
            onError: (err) => toast({ tone: "error", title: "Couldn’t change it", description: err instanceof Error ? err.message : "Please try again." }),
          }
        );
      }}
    >
      <Input type="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} autoFocus />
      <Input type="password" aria-label="New password" placeholder="New, 8+ characters" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      <Input type="password" aria-label="Confirm new password" placeholder="Confirm new" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={mismatch} />
      <div className="flex items-center justify-end gap-2 sm:col-span-3">
        {mismatch ? (
          <span className="mr-auto text-xs text-danger">The new passwords don’t match.</span>
        ) : (
          <span className="mr-auto text-xs text-ink-subtle">You’ll be signed out everywhere and sign in again with the new one.</span>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={change.isPending} disabled={!current || next.length < 8 || confirm !== next}>
          Save password
        </Button>
      </div>
    </form>
  );
}

/* ---------------- Inbox ---------------- */

const INBOX_ICON: Record<InboxIconName, { Icon: LucideIcon; cls: string }> = {
  report: { Icon: ShieldAlert, cls: "bg-danger-soft text-danger" },
  ticket: { Icon: Mail, cls: "bg-brand-50 text-brand-500" },
  mention: { Icon: AtSign, cls: "bg-blue-50 text-blue-600" },
  content: { Icon: FileText, cls: "bg-surface-page text-ink-muted" },
  invite: { Icon: UserCheck, cls: "bg-surface-page text-ink-muted" },
  flag: { Icon: Flag, cls: "bg-[#fdf0e3] text-[#c2701f]" },
};
const FILTERS: Array<[InboxFilter, string]> = [
  ["all", "All"],
  ["mention", "Mentions"],
  ["assigned", "Assigned to me"],
  ["reply", "Replies"],
];

function InboxPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [filter, setFilter] = useState<InboxFilter>("all");
  const { data, isPending } = useInbox(filter);
  const markRead = useMarkInboxRead();
  const go = (i: InboxItem) => {
    if (!i.read) markRead.mutate(i.id);
    onClose();
    router.push(i.href);
  };

  return (
    <>
      <PanelHeader title="Inbox" onClose={onClose}>
        <Button variant="outline" size="sm" disabled={!data?.counts[filter] || markRead.isPending} onClick={() => markRead.mutate({ all: filter })}>
          {filter === "all" ? "Mark all read" : "Mark these read"}
        </Button>
      </PanelHeader>
      <div role="tablist" aria-label="Inbox filter" className="flex shrink-0 gap-2 overflow-x-auto border-b border-line px-5 py-3">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "h-8 shrink-0 rounded-md border px-3 text-xs font-medium transition-colors",
              filter === value ? "border-brand-50 bg-brand-50 text-brand-500" : "border-line text-ink hover:bg-surface-page"
            )}
          >
            {label}
            {data && ` (${data.counts[value]})`}
          </button>
        ))}
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
        {isPending
          ? Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="px-5 py-4">
                <Skeleton className="h-10 w-full" />
              </li>
            ))
          : data?.items.map((i) => {
              const s = INBOX_ICON[i.icon];
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => go(i)} className={cn("flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-surface-page", !i.read && "bg-brand-50/40")}>
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", s.cls)}>
                      <s.Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm text-ink", !i.read && "font-medium")}>{i.title}</span>
                      <span className="block truncate text-xs text-ink-subtle">{i.detail}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 pt-0.5 text-[11px] text-ink-subtle">
                      {when(i.at, data.now)}
                      <span aria-label={i.read ? undefined : "Unread"} className={cn("size-2 rounded-full", i.read ? "bg-transparent" : "bg-brand-500")} />
                    </span>
                  </button>
                </li>
              );
            })}
        {data && data.items.length === 0 && <li className="px-5 py-12 text-center text-sm text-ink-muted">Nothing here.</li>}
        {data && data.total > data.items.length && (
          <li className="px-5 py-3 text-center text-xs text-ink-subtle">Showing the newest {data.items.length} of {data.total}. Items older than 90 days are cleared.</li>
        )}
      </ul>
    </>
  );
}

/* ---------------- Urgent ---------------- */

const URGENT_ICON: Record<UrgentKind, LucideIcon> = { crisis: LifeBuoy, promise: Clock, strike: ShieldAlert };

function UrgentPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { data, isPending } = useUrgent();
  return (
    <>
      <PanelHeader title="Urgent" onClose={onClose}>
        {data && data.length > 0 && <span className="rounded-md bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">{data.length} OPEN</span>}
      </PanelHeader>
      <p className="flex shrink-0 items-center gap-2 bg-danger-soft px-5 py-2.5 text-xs text-danger">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        Urgent means a crisis signal waiting on a person, an anonymous post past the 6-hour promise, or a ticket past the 24-hour reply promise.
      </p>
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
        {isPending && (
          <li className="px-5 py-4">
            <Skeleton className="h-10 w-full" />
          </li>
        )}
        {data?.map((u, i) => {
          const Icon = URGENT_ICON[u.kind];
          return (
            <li key={u.id} className="flex items-center gap-3 px-5 py-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-danger">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink">{u.title}</span>
                <span className="block truncate text-xs text-ink-subtle">{u.detail}</span>
              </span>
              <Button
                size="sm"
                variant={i === 0 ? "primary" : "outline"}
                onClick={() => {
                  onClose();
                  router.push(u.href);
                }}
              >
                Open it
              </Button>
            </li>
          );
        })}
        {data && data.length === 0 && <li className="px-5 py-12 text-center text-sm text-ink-muted">Nothing urgent. Good.</li>}
      </ul>
    </>
  );
}

/* ---------------- Log out ---------------- */

function LogoutPanel({ onClose, onStay }: { onClose: () => void; onStay: () => void }) {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const logOut = useAdminLogout();
  const leave = (everywhere: boolean) =>
    logOut.mutate(everywhere, {
      onSettled: () => {
        onClose();
        toast({ tone: "success", title: everywhere ? "Logged out everywhere" : "Logged out", description: everywhere ? "Every device will need to sign in again." : undefined });
        router.replace("/sign-in");
      },
    });
  return (
    <>
      <PanelHeader title="Log out" onClose={onClose} />
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger">
          <LogOut className="size-6" aria-hidden />
        </span>
        <h3 className="mt-5 text-lg font-medium text-ink">Log out of DANG admin?</h3>
        <p className="mt-2 max-w-[360px] text-sm text-ink-muted">
          This signs you out on this device only. Your other devices stay signed in unless you log out everywhere.
        </p>
        <div className="mt-6 flex w-full max-w-[260px] flex-col gap-2">
          <Button variant="danger" loading={logOut.isPending && logOut.variables === false} disabled={logOut.isPending} onClick={() => leave(false)}>
            Log out
          </Button>
          <Button variant="outline" loading={logOut.isPending && logOut.variables === true} disabled={logOut.isPending} onClick={() => leave(true)}>
            Log out everywhere
          </Button>
          <Button variant="outline" disabled={logOut.isPending} onClick={onStay}>
            Stay signed in
          </Button>
        </div>
      </div>
    </>
  );
}
