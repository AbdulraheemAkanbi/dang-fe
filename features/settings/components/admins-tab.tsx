"use client";

import { Award, Copy, History, Mail, MoreVertical, Trash2, UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { FilterChips } from "@/components/ui/filter-chips";
import { Input } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { SearchInput } from "@/components/ui/search-input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { useCurrentAdmin } from "@/features/auth/hooks/use-auth";
import { errorMessage, type AdminInvite, type GrantableRole, type SettingsAdmin } from "@/services";
import { useAdmins, useCancelInvite, useChangeRole, useInviteAdmin, useRemoveAdmin, useResendInvite } from "../hooks/use-settings";
import { GRANTABLE, ROLE_INVITE_NOTE, ROLE_NAME, ROLE_REACH, ROLE_SHORT, ROLES } from "../roles";
import type { SettingsRole } from "../types";
import { lastActive, LoadError, PersonChip, RoleBadge, SettingsCard } from "./shared";

type GrantRole = GrantableRole;
const icon = (Icon: typeof Mail) => <Icon className="size-4" aria-hidden />;
const first = (name: string) => name.split(" ")[0] ?? name;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function useCopyLink() {
  const toast = useToastStore((s) => s.push);
  return (link: string) =>
    void navigator.clipboard
      .writeText(link)
      .then(() => toast({ tone: "success", title: "Link copied", description: "Only send it to the person it is for." }))
      .catch(() => toast({ tone: "error", title: "Couldn’t copy the link" }));
}

export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToastStore((s) => s.push);
  const invite = useInviteAdmin();
  const copy = useCopyLink();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<GrantRole>("MODERATOR");
  const [error, setError] = useState("");
  const close = () => {
    setEmail("");
    setRole("MODERATOR");
    setError("");
    onClose();
  };
  return (
    <DecisionDialog
      open={open}
      icon={<UserPlus className="size-5" aria-hidden />}
      tile="bg-brand-50 text-brand-500"
      title="Invite somebody into the admin"
      description="They get an email with a link that expires in seven days. Nothing is visible to them until they accept."
      confirmLabel="Send the invite"
      confirmDisabled={!EMAIL.test(email.trim())}
      loading={invite.isPending}
      onCancel={close}
      onConfirm={() =>
        invite.mutate(
          { email: email.trim().toLowerCase(), role },
          {
            onSuccess: (i) => {
              const link = i.link;
              toast({
                tone: "success",
                icon: Mail,
                title: "Invite sent",
                description: `${i.email} as ${ROLE_NAME[i.role]}, expires in 7 days`,
                action: link ? { label: "Copy link", onClick: () => copy(link) } : undefined,
              });
              close();
            },
            onError: (e) => setError(errorMessage(e, "Couldn’t send the invite.")),
          }
        )
      }
    >
      <div>
        <FieldLabel htmlFor="inv-email">Email address</FieldLabel>
        <Input
          id="inv-email"
          type="email"
          autoComplete="off"
          value={email}
          invalid={Boolean(error)}
          placeholder="name@example.com"
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
        />
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-ink">Role</p>
        <OptionPicker label="Role" value={role} onChange={setRole} options={GRANTABLE.map((r) => ({ value: r, label: ROLE_NAME[r], description: ROLE_SHORT[r] }))} />
        <p className="mt-2 text-xs text-ink-subtle">{ROLE_INVITE_NOTE[role]}</p>
      </div>
    </DecisionDialog>
  );
}

export function AdminsTab() {
  const router = useRouter();
  const toast = useToastStore((s) => s.push);
  const [tab, setTab] = useState<"active" | "invited">("active");
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);
  const [role, setRole] = useState<SettingsRole | "">("");
  const { data, isPending, error } = useAdmins(debounced, role);
  const me = useCurrentAdmin().data;
  const copy = useCopyLink();
  /** Owner: anyone but the Owner. Admin: Moderators and Editors. Nobody changes their own role. */
  const canManage = (a: SettingsAdmin) =>
    a.role !== "SUPER_ADMIN" && a.id !== me?.id && (me?.role === "SUPER_ADMIN" || (me?.role === "ADMIN" && (a.role === "MODERATOR" || a.role === "EDITOR")));
  const change = useChangeRole();
  const remove = useRemoveAdmin();
  const resend = useResendInvite();
  const cancel = useCancelInvite();
  const [changing, setChanging] = useState<{ kind: "admin" | "invite"; id: string; name: string; role: GrantRole } | null>(null);
  const [nextRole, setNextRole] = useState<GrantRole>("EDITOR");
  const [removing, setRemoving] = useState<SettingsAdmin | null>(null);
  const [cancelling, setCancelling] = useState<AdminInvite | null>(null);
  const now = data?.now ?? 0;
  const fail = (e: unknown) => toast({ tone: "error", title: "Couldn’t complete that", description: errorMessage(e) });
  const startChange = (c: NonNullable<typeof changing>) => {
    setChanging(c);
    setNextRole(c.role);
  };

  const activeCols: DataTableColumn<SettingsAdmin>[] = [
    {
      id: "person",
      header: "Person",
      cell: (a) => (
        <span className="flex items-center gap-3">
          <Avatar name={a.name} src={a.avatarUrl} className="size-10" />
          <span>
            <span className="block font-medium text-ink">{a.name}</span>
            <span className="block text-xs text-ink-subtle">{a.email}</span>
          </span>
        </span>
      ),
    },
    { id: "role", header: "Role", cell: (a) => <RoleBadge role={a.role} /> },
    { id: "active", header: "Last active", cell: (a) => lastActive(a.lastActiveAt, now) },
    { id: "by", header: "Added by", cell: (a) => <PersonChip person={a.addedBy} meId={me?.id} /> },
    {
      id: "menu",
      header: <span className="sr-only">Actions</span>,
      className: "w-12",
      cell: (a) =>
        !canManage(a) ? (
          <DropdownMenu
            label={`Actions for ${a.name}`}
            width={230}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={[{ id: "log", label: "See what they did", icon: icon(History), onSelect: () => router.push(`/settings/audit/${a.id}`) }]}
          />
        ) : (
          <DropdownMenu
            label={`Actions for ${a.name}`}
            width={230}
            triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
            trigger={<MoreVertical className="size-4" aria-hidden />}
            items={[
              { id: "role", label: "Change the role", icon: icon(Award), onSelect: () => startChange({ kind: "admin", id: a.id, name: a.name, role: a.role as GrantRole }) },
              { id: "log", label: "See what they did", icon: icon(History), onSelect: () => router.push(`/settings/audit/${a.id}`) },
              { id: "remove", label: "Remove from the admin", tone: "danger", divider: true, icon: icon(UserMinus), onSelect: () => setRemoving(a) },
            ]}
          />
        ),
    },
  ];

  const invitedCols: DataTableColumn<AdminInvite>[] = [
    {
      id: "person",
      header: "Person",
      cell: (i) => (
        <span className="flex items-center gap-3">
          <Avatar name={i.email} className="size-10" />
          <span>
            <span className="block font-medium text-ink">{i.email}</span>
            <span className="block text-xs text-ink-subtle">invited {lastActive(i.invitedAt, now).toLowerCase()}</span>
          </span>
        </span>
      ),
    },
    { id: "role", header: "Role", cell: (i) => <RoleBadge role={i.role} /> },
    {
      id: "active",
      header: "Last active",
      cell: (i) => {
        const expired = i.expired || (i.expiresAt ? new Date(i.expiresAt).getTime() < now : now - new Date(i.invitedAt).getTime() > 7 * 86_400_000);
        return <span className="text-[#c2701f]">{expired ? "Link expired" : "Not accepted"}</span>;
      },
    },
    { id: "by", header: "Added by", cell: (i) => <PersonChip person={i.invitedBy} meId={me?.id} /> },
    {
      id: "menu",
      header: <span className="sr-only">Actions</span>,
      className: "w-12",
      cell: (i) => (
        <DropdownMenu
          label={`Actions for ${i.email}`}
          width={220}
          triggerClassName="rounded-md p-1.5 text-ink hover:bg-black/5"
          trigger={<MoreVertical className="size-4" aria-hidden />}
          items={[
            {
              id: "resend",
              label: "Resend the invite",
              icon: icon(Mail),
              onSelect: () =>
                resend.mutate(i.id, {
                  onSuccess: (fresh) => {
                    const link = fresh.link;
                    toast({ tone: "success", icon: Mail, title: "Invite resent", description: `${i.email}, a new 7 day link. The old one no longer works.`, action: link ? { label: "Copy link", onClick: () => copy(link) } : undefined });
                  },
                  onError: fail,
                }),
            },
            { id: "role", label: "Change the role", icon: icon(Award), onSelect: () => startChange({ kind: "invite", id: i.id, name: i.email, role: i.role }) },
            // The list doesn't carry the link; it is only returned when the invite is sent or resent.
            ...(i.link ? [{ id: "copy", label: "Copy the link", icon: icon(Copy), onSelect: () => copy(i.link!) }] : []),
            { id: "cancel", label: "Cancel the invite", tone: "danger", divider: true, icon: icon(Trash2), onSelect: () => setCancelling(i) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <FilterChips
          ariaLabel="Active or invited"
          value={tab}
          onChange={setTab}
          options={[
            { value: "active", label: "Active", count: data?.active.length },
            { value: "invited", label: "Invited", count: data?.invited.length },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SearchInput aria-label="Search people" placeholder="Search people" value={search} onChange={(e) => setSearch(e.target.value)} wrapperClassName="w-full sm:w-auto sm:flex-1" className="h-11" />
          <OptionPicker
            label="Role"
            value={role}
            onChange={setRole}
            trigger={role ? ROLE_NAME[role] : "Role"}
            className="w-auto min-w-[100px]"
            menuClassName="w-[220px]"
            align="end"
            options={[
              { value: "", label: "Every role", count: data?.roleCounts[""] },
              ...ROLES.map((r, i) => ({ value: r, label: ROLE_NAME[r], count: data?.roleCounts[r], divider: i === 0 })),
            ]}
          />
        </div>
        <div className="mt-4">
          {error && !data ? (
            <LoadError error={error} what="the admin users" />
          ) : tab === "active" ? (
            <DataTable columns={activeCols} rows={data?.active ?? []} getRowId={(a) => a.id} isLoading={isPending} minWidth={760} emptyState="Nobody matches." />
          ) : (
            <DataTable columns={invitedCols} rows={data?.invited ?? []} getRowId={(i) => i.id} isLoading={isPending} minWidth={760} emptyState="No invites waiting." />
          )}
        </div>
      </Card>

      <SettingsCard title="What each role can do" description="Owner is Ifedayo and cannot be changed from here.">
        <ul className="divide-y divide-line px-5">
          {ROLES.map((r) => (
            <li key={r} className="flex items-center gap-4 py-3.5 text-sm text-ink-muted">
              <span className="w-24 shrink-0">
                <RoleBadge role={r} />
              </span>
              {ROLE_REACH[r]}
            </li>
          ))}
        </ul>
      </SettingsCard>

      <DecisionDialog
        open={changing !== null}
        icon={<Award className="size-5" aria-hidden />}
        tile="bg-[#fdf0e3] text-[#c2701f]"
        title={changing?.kind === "admin" ? `Change what ${first(changing.name)} can reach` : `Change the role on this invite`}
        description={
          changing?.kind === "admin"
            ? "This takes effect the moment you save it. If she is in the middle of something she will be bounced out of it."
            : "The invite keeps the same link. They get the new role when they accept."
        }
        confirmLabel="Save the role"
        confirmDisabled={nextRole === changing?.role}
        loading={change.isPending}
        onCancel={() => setChanging(null)}
        onConfirm={() =>
          changing &&
          change.mutate(
            { kind: changing.kind, id: changing.id, role: nextRole },
            {
              onSuccess: () => {
                toast({ tone: "success", icon: Award, title: "Role changed", description: `${changing.name} is now ${ROLE_NAME[nextRole]}` });
                setChanging(null);
              },
              onError: fail,
            }
          )
        }
      >
        <fieldset className="space-y-2">
          <legend className="sr-only">Role</legend>
          {GRANTABLE.map((r) => (
            <label
              key={r}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3",
                nextRole === r ? "border-brand-500 bg-brand-50/40 ring-1 ring-brand-500" : "border-line hover:bg-surface-page"
              )}
            >
              <input type="radio" name="role" className="size-4 accent-brand-500" checked={nextRole === r} onChange={() => setNextRole(r)} />
              <span>
                <span className="block text-sm font-medium text-ink">{ROLE_NAME[r]}</span>
                <span className="block text-xs text-ink-subtle">{ROLE_SHORT[r]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </DecisionDialog>

      <DecisionDialog
        open={removing !== null}
        icon={<UserMinus className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Remove ${removing ? first(removing.name) : ""} from the admin?`}
        description="She loses access immediately. Her membership is untouched, she just cannot open the dashboard. Everything she did stays in the audit log with her name on it."
        confirmLabel="Remove her"
        confirmVariant="danger"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast({ tone: "success", icon: UserMinus, title: "Removed from the admin", description: `${removing.name} can no longer open the dashboard` });
              setRemoving(null);
            },
            onError: fail,
          })
        }
      />

      <DecisionDialog
        open={cancelling !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title="Cancel this invite?"
        description={`The link sent to ${cancelling?.email ?? ""} stops working straight away. You can invite them again later.`}
        confirmLabel="Cancel the invite"
        confirmVariant="danger"
        loading={cancel.isPending}
        onCancel={() => setCancelling(null)}
        onConfirm={() =>
          cancelling &&
          cancel.mutate(cancelling.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Invite cancelled", description: cancelling.email });
              setCancelling(null);
            },
            onError: fail,
          })
        }
      />
    </div>
  );
}
