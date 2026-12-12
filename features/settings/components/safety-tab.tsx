"use client";

import { Eye, EyeOff, LifeBuoy, MoreVertical, Pencil, Plus, Trash2, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { errorMessage, type CrisisResource, type CrisisSensitivity, type ReportReason } from "@/services";
import { useToastStore } from "@/stores/toast-store";
import {
  useAddReportReason,
  useAdmins,
  useCrisisResources,
  useRemoveCrisisResource,
  useRemoveReportReason,
  useReorderReportReasons,
  useReportReasons,
  useSafetySettings,
  useSaveCrisisResource,
  useUpdateReportReason,
  useUpdateSafety,
} from "../hooks/use-settings";
import { ROLE_NAME } from "../roles";
import { CrisisKeywordsCard } from "./crisis-keywords-card";
import { LoadError, Segmented, SettingRow, SettingsCard } from "./shared";

const SENSITIVITY: ReadonlyArray<{ value: CrisisSensitivity; label: string }> = [
  { value: "OFF", label: "Off" },
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
];
/** Picker value for "alert everyone" (the API's null). */
const EVERYONE = "";
const icon = (Icon: typeof Pencil) => <Icon className="size-4" aria-hidden />;
const EMPTY_LINE = { region: "", name: "", contact: "", hours: "" };

function CrisisResourcesCard() {
  const toast = useToastStore((s) => s.push);
  const { data, error } = useCrisisResources();
  const save = useSaveCrisisResource();
  const remove = useRemoveCrisisResource();
  const [editing, setEditing] = useState<CrisisResource | "new" | null>(null);
  const [removing, setRemoving] = useState<CrisisResource | null>(null);
  const [line, setLine] = useState(EMPTY_LINE);
  const fail = (e: unknown) => toast({ tone: "error", title: "Not saved", description: errorMessage(e) });
  const open = (r: CrisisResource | "new") => {
    setEditing(r);
    setLine(r === "new" ? EMPTY_LINE : { region: r.region, name: r.name, contact: r.contact, hours: r.hours });
  };
  const current = editing && editing !== "new" ? editing : null;

  return (
    <SettingsCard
      title="Crisis resources"
      description="What a member receives when a moderator sends support from a crisis signal. Kept here so they are updated in one place rather than typed into a message."
    >
      {error && !data ? (
        <div className="p-4">
          <LoadError error={error} what="the crisis resources" />
        </div>
      ) : !data ? (
        <Skeleton className="m-4 h-32 rounded-lg" />
      ) : (
        <ul>
          {data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", r.isActive ? "bg-success-soft text-success" : "bg-surface-page text-ink-muted")}>
                <LifeBuoy className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{r.region}</p>
                <p className="truncate text-xs text-ink-subtle">{[r.name, r.contact, r.hours].filter(Boolean).join(" · ")}</p>
              </div>
              {r.isActive ? <Badge tone="success">Set</Badge> : <Badge className="border-0 bg-surface-page text-ink-muted">Switched off</Badge>}
              <Button variant="outline" size="sm" onClick={() => open(r)}>
                Edit
              </Button>
              <DropdownMenu
                label={`Actions for ${r.region}`}
                width={200}
                triggerClassName="rounded-md p-1 text-ink-muted hover:bg-black/5"
                trigger={<MoreVertical className="size-4" aria-hidden />}
                items={[
                  {
                    id: "toggle",
                    label: r.isActive ? "Switch it off" : "Switch it on",
                    icon: icon(r.isActive ? EyeOff : Eye),
                    onSelect: () =>
                      save.mutate(
                        { id: r.id, input: { region: r.region, name: r.name, contact: r.contact, isActive: !r.isActive } },
                        { onSuccess: () => toast({ tone: "success", title: r.isActive ? "Line switched off" : "Line switched on", description: r.region }), onError: fail }
                      ),
                  },
                  { id: "remove", label: "Remove it", tone: "danger", divider: true, icon: icon(Trash2), onSelect: () => setRemoving(r) },
                ]}
              />
            </li>
          ))}
          <li className="px-5 py-3">
            <Button variant="outline" size="sm" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => open("new")}>
              Add a support line
            </Button>
          </li>
        </ul>
      )}
      {data && data.filter((r) => r.isActive).length === 0 && (
        <div className="p-4">
          <p role="status" className="flex gap-2 rounded-lg border border-[#f3d9a8] bg-warning-soft px-4 py-3 text-xs leading-5 text-[#9a6b12]">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            No support lines are switched on. A moderator can still send a check-in, but the message goes out without anywhere to point her. Get the numbers from a verified source before launch, not from memory.
          </p>
        </div>
      )}

      <DecisionDialog
        open={editing !== null}
        icon={<LifeBuoy className="size-5" aria-hidden />}
        tile="bg-success-soft text-success"
        title={current ? `Edit the support line for ${current.region}` : "Add a support line"}
        description="This is what a moderator sends from a crisis signal. Put in something you have checked yourself today, not something remembered."
        confirmLabel="Save the line"
        confirmDisabled={line.region.trim().length < 2 || line.name.trim().length < 2 || line.contact.trim().length < 2}
        loading={save.isPending}
        onCancel={() => setEditing(null)}
        onConfirm={() =>
          save.mutate(
            { id: current?.id, input: { region: line.region.trim(), name: line.name.trim(), contact: line.contact.trim(), hours: line.hours.trim() || undefined } },
            {
              onSuccess: () => {
                toast({ tone: "success", icon: LifeBuoy, title: "Support line saved", description: `${line.region.trim()} · ${line.name.trim()}` });
                setEditing(null);
              },
              onError: fail,
            }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="line-region">Where it is for</FieldLabel>
          <Input id="line-region" placeholder="e.g. Nigeria, United Kingdom, Inside DANG" maxLength={60} value={line.region} onChange={(e) => setLine((l) => ({ ...l, region: e.target.value }))} />
        </div>
        <div>
          <FieldLabel htmlFor="line-name">What it is called</FieldLabel>
          <Input id="line-name" placeholder="Name of the organisation" maxLength={120} value={line.name} onChange={(e) => setLine((l) => ({ ...l, name: e.target.value }))} />
        </div>
        <div>
          <FieldLabel htmlFor="line-contact">How to reach it</FieldLabel>
          <Input id="line-contact" placeholder="Phone number, or a link" maxLength={200} value={line.contact} onChange={(e) => setLine((l) => ({ ...l, contact: e.target.value }))} />
        </div>
        <div>
          <FieldLabel htmlFor="line-hours">When it is open</FieldLabel>
          <Input id="line-hours" placeholder="e.g. 24 hours, or 9am to 5pm WAT" maxLength={120} value={line.hours} onChange={(e) => setLine((l) => ({ ...l, hours: e.target.value }))} />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={removing !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Remove the ${removing?.region ?? ""} line?`}
        description="Moderators stop seeing it straight away. Messages already sent keep the details they had."
        confirmLabel="Remove it"
        confirmVariant="danger"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Support line removed", description: removing.region });
              setRemoving(null);
            },
            onError: fail,
          })
        }
      />
    </SettingsCard>
  );
}

function ReportReasonsCard() {
  const toast = useToastStore((s) => s.push);
  const { data, error } = useReportReasons();
  const reorder = useReorderReportReasons();
  const update = useUpdateReportReason();
  const add = useAddReportReason();
  const remove = useRemoveReportReason();
  const [renaming, setRenaming] = useState<ReportReason | "new" | null>(null);
  const [removing, setRemoving] = useState<ReportReason | null>(null);
  const [label, setLabel] = useState("");
  const fail = (e: unknown) => toast({ tone: "error", title: "Not saved", description: errorMessage(e) });
  const reasons = data ?? [];
  const movable = reasons.filter((r) => !r.isCatchAll);
  const pinned = reasons.filter((r) => r.isCatchAll);
  const current = renaming && renaming !== "new" ? renaming : null;
  const taken = reasons.some((r) => r.id !== current?.id && r.label.toLowerCase() === label.trim().toLowerCase());

  const menu = (r: ReportReason) => (
    <DropdownMenu
      label={`Actions for ${r.label}`}
      width={190}
      triggerClassName="rounded-md p-1 text-ink-muted hover:bg-black/5"
      trigger={<MoreVertical className="size-4" aria-hidden />}
      items={[
        {
          id: "rename",
          label: "Rename",
          icon: icon(Pencil),
          onSelect: () => {
            setRenaming(r);
            setLabel(r.label);
          },
        },
        ...(r.isCatchAll
          ? []
          : [
              {
                id: "toggle",
                label: r.isActive ? "Switch it off" : "Switch it on",
                icon: icon(r.isActive ? EyeOff : Eye),
                onSelect: () =>
                  update.mutate(
                    { id: r.id, isActive: !r.isActive },
                    {
                      onSuccess: () =>
                        toast({ tone: "success", title: r.isActive ? "Reason switched off" : "Reason switched on", description: r.isActive ? `Members can no longer pick ${r.label}` : `Members can pick ${r.label} again` }),
                      onError: fail,
                    }
                  ),
              },
              { id: "remove", label: "Remove it", tone: "danger" as const, divider: true, icon: icon(Trash2), onSelect: () => setRemoving(r) },
            ]),
      ]}
    />
  );
  const row = (r: ReportReason) => (
    <>
      <span className={cn("flex-1 text-sm", r.isActive ? "text-ink" : "text-ink-subtle line-through")}>{r.label}</span>
      {!r.isActive && <Badge className="border-0 bg-surface-page text-ink-muted">Switched off</Badge>}
      {r.isCatchAll && <Badge className="border-0 bg-surface-page text-ink-muted">Always last</Badge>}
      {menu(r)}
    </>
  );

  return (
    <SettingsCard title="Why members can report something" description="This list is what a member picks from, and it is the same list moderation filters by.">
      {error && !data ? (
        <div className="p-4">
          <LoadError error={error} what="the report reasons" />
        </div>
      ) : !data ? (
        <Skeleton className="m-4 h-48 rounded-lg" />
      ) : (
        <div className="px-3 py-2">
          <SortableList
            items={movable}
            onReorder={(next) =>
              reorder.mutate([...next, ...pinned], {
                onSuccess: () => toast({ tone: "success", title: "Order saved", description: "Members see the new order next time they report" }),
                onError: fail,
              })
            }
            renderItem={(r, handle) => (
              <div className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-page">
                {handle}
                {row(r)}
              </div>
            )}
          />
          {pinned.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-lg px-2 py-2.5">
              <span className="w-4" aria-hidden />
              {row(r)}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-2 pt-3">
            <p className="text-xs text-ink-subtle">Drag to reorder. Changing a reason here renames it everywhere, including on reports already raised.</p>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="size-4" aria-hidden />}
              onClick={() => {
                setRenaming("new");
                setLabel("");
              }}
            >
              Add a reason
            </Button>
          </div>
        </div>
      )}

      <DecisionDialog
        open={renaming !== null}
        icon={<Pencil className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={current ? `Rename ${current.label}` : "Add a report reason"}
        description={current ? "It changes everywhere: the list members pick from, the moderation filters, and the reports already raised." : "It goes above Something else. Drag it where you want it afterwards."}
        confirmLabel={current ? "Rename it" : "Add it"}
        confirmDisabled={label.trim().length < 2 || label.trim() === current?.label || taken}
        loading={update.isPending || add.isPending}
        onCancel={() => setRenaming(null)}
        onConfirm={() => {
          const next = label.trim();
          const done = () => setRenaming(null);
          if (current)
            update.mutate(
              { id: current.id, label: next },
              {
                onSuccess: () => {
                  toast({ tone: "success", title: "Reason renamed", description: `${current.label} is now ${next}` });
                  done();
                },
                onError: fail,
              }
            );
          else
            add.mutate(next, {
              onSuccess: () => {
                toast({ tone: "success", title: "Reason added", description: next });
                done();
              },
              onError: fail,
            });
        }}
      >
        <div>
          <FieldLabel htmlFor="reason-label">Name</FieldLabel>
          <Input id="reason-label" maxLength={60} value={label} invalid={taken} onChange={(e) => setLabel(e.target.value)} />
          {taken && <p className="mt-1 text-xs text-danger">There is already a reason with that name.</p>}
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={removing !== null}
        icon={<Trash2 className="size-5" aria-hidden />}
        tile="bg-danger-soft text-danger"
        title={`Remove ${removing?.label ?? ""}?`}
        description="Members can no longer pick it. If reports already use it, switching it off is the safer choice."
        confirmLabel="Remove it"
        confirmVariant="danger"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast({ tone: "success", title: "Reason removed", description: removing.label });
              setRemoving(null);
            },
            onError: fail,
          })
        }
      />
    </SettingsCard>
  );
}

function FlaggingCard() {
  const toast = useToastStore((s) => s.push);
  const { data, error } = useSafetySettings();
  const team = useAdmins("", "").data?.active ?? [];
  const update = useUpdateSafety();
  const fail = (e: unknown) => toast({ tone: "error", title: "Not saved", description: errorMessage(e) });
  const patch = (p: Parameters<typeof update.mutate>[0], what: string) => update.mutate(p, { onSuccess: () => toast({ tone: "success", title: "Saved", description: what }), onError: fail });

  if (error && !data) return <LoadError error={error} what="the flagging settings" />;
  if (!data) return <Skeleton className="h-56 rounded-card" />;

  const alertable = team.filter((a) => a.role !== "EDITOR");
  const alertTo = data.crisisAlertUserId ? (alertable.find((a) => a.id === data.crisisAlertUserId) ?? data.crisisAlertUser) : null;
  const level = SENSITIVITY.find((s) => s.value === data.crisisSensitivity)?.label ?? "";

  return (
    <SettingsCard title="Automatic flagging" description="How hard the system looks for language about harm before putting a post in front of a human.">
      <SettingRow label="Sensitivity" hint={data.crisisSensitivity === "OFF" ? "Nothing is flagged. Crisis signals stay empty" : "Higher catches more, and is wrong more often"}>
        <Segmented
          label="Sensitivity"
          value={data.crisisSensitivity}
          options={SENSITIVITY}
          onChange={(crisisSensitivity) => patch({ crisisSensitivity }, `Automatic flagging is ${SENSITIVITY.find((s) => s.value === crisisSensitivity)?.label.toLowerCase()}`)}
        />
      </SettingRow>
      <SettingRow label="Who gets the alert" hint="Anything flagged goes to this person immediately">
        <div className="w-full sm:w-[300px]">
          <OptionPicker
            label="Who gets the alert"
            value={data.crisisAlertUserId ?? EVERYONE}
            onChange={(id) =>
              patch({ crisisAlertUserId: id === EVERYONE ? null : id }, id === EVERYONE ? "Alerts go to every Moderator, Admin and the Owner" : `Alerts go to ${alertable.find((a) => a.id === id)?.name ?? "them"}`)
            }
            trigger={alertTo ? alertTo.name : "Everyone on the safety team"}
            menuClassName="w-[280px]"
            align="end"
            searchPlaceholder="Search admins"
            options={[
              { value: EVERYONE, label: "Everyone on the safety team", description: "Every Moderator, Admin and the Owner", icon: <Users className="size-5 text-ink-muted" aria-hidden /> },
              ...alertable.map((a, i) => ({
                value: a.id,
                label: a.name,
                description: a.role === "SUPER_ADMIN" ? "Owner" : a.role === "OTHER" ? "Staff" : ROLE_NAME[a.role],
                divider: i === 0,
                icon: <Avatar name={a.name} src={a.avatarUrl} className="size-7" />,
              })),
            ]}
          />
        </div>
      </SettingRow>
      <SettingRow label="Also alert the Owner" hint={`For every new signal${level ? ` at ${level.toLowerCase()} sensitivity` : ""}`}>
        <Switch
          aria-label="Also alert the Owner"
          checked={data.alsoAlertOwner}
          disabled={update.isPending}
          onChange={(e) => patch({ alsoAlertOwner: e.target.checked }, e.target.checked ? "The Owner gets every new signal" : "The Owner no longer gets every signal")}
          className="h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6"
        />
      </SettingRow>
    </SettingsCard>
  );
}

export function SafetyTab() {
  return (
    <div className="space-y-6">
      <CrisisResourcesCard />
      <ReportReasonsCard />
      <FlaggingCard />
      <CrisisKeywordsCard />
    </div>
  );
}
