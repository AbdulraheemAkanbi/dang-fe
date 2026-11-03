"use client";

import { LifeBuoy, MoreVertical, Pencil, TriangleAlert } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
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
import { useToastStore } from "@/stores/toast-store";
import { adminStore, ROLE_LABEL } from "../data/mock";
import { settingsKeys, useSafetySettings, useSaveReasons, useSaveResource, useUpdateSafety } from "../hooks/use-settings";
import type { CrisisResource, ReportReasonSetting, SafetySettings, Sensitivity } from "../types";
import { Segmented, SettingRow, SettingsCard } from "./shared";

const SENSITIVITY: ReadonlyArray<{ value: Sensitivity; label: string }> = [
  { value: "off", label: "Off" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export function SafetyTab() {
  const toast = useToastStore((s) => s.push);
  const qc = useQueryClient();
  const { data } = useSafetySettings();
  const saveResource = useSaveResource();
  const update = useUpdateSafety();
  const saveReasons = useSaveReasons();
  const [editing, setEditing] = useState<CrisisResource | null>(null);
  const [line, setLine] = useState({ name: "", contact: "", hours: "" });
  const [renaming, setRenaming] = useState<ReportReasonSetting | null>(null);
  const [label, setLabel] = useState("");

  if (!data)
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-80 rounded-card" />
      </div>
    );

  const fail = (e: unknown) => toast({ tone: "error", title: "Not saved", description: e instanceof Error ? e.message : "Please try again." });
  const empty = data.resources.filter((r) => !r.name);
  const movable = data.reasons.filter((r) => !r.pinnedLast);
  const pinned = data.reasons.filter((r) => r.pinnedLast);
  const patch = (p: Parameters<typeof update.mutate>[0], what: string) =>
    update.mutate(p, { onSuccess: () => toast({ tone: "success", title: "Saved", description: what }), onError: fail });
  const alertTo = adminStore.find((a) => a.id === data.alertAdminId);

  return (
    <div className="space-y-6">
      <SettingsCard
        title="Crisis resources"
        description="What a member receives when a moderator sends support from a crisis signal. Kept here so they are updated in one place rather than typed into a message."
      >
        <ul>
          {data.resources.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", r.builtIn ? "bg-success-soft text-success" : "bg-[#fdf0e3] text-[#c2701f]")}>
                <LifeBuoy className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{r.region}</p>
                <p className="truncate text-xs text-ink-subtle">{r.name ? [r.name, r.contact, r.hours].filter(Boolean).join(" · ") : "Set this with a verified line"}</p>
              </div>
              {r.builtIn ? (
                <Badge tone="success">Always on</Badge>
              ) : r.name ? (
                <Badge tone="success">Set</Badge>
              ) : (
                <Badge tone="warning">Not set yet</Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditing(r);
                  setLine({ name: r.name, contact: r.contact, hours: r.hours });
                }}
              >
                {r.name ? "Edit" : "Add a line"}
              </Button>
            </li>
          ))}
        </ul>
        {empty.length > 0 && (
          <div className="p-4">
            <p role="status" className="flex gap-2 rounded-lg border border-[#f3d9a8] bg-warning-soft px-4 py-3 text-xs leading-5 text-[#9a6b12]">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {empty.length === 1 ? "One of these is empty." : `${["Zero", "One", "Two", "Three"][empty.length] ?? empty.length} of these are empty.`} A moderator can still send a check-in, but the message goes out
              without anywhere to point her. Get the numbers from a verified source before launch, not from memory.
            </p>
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Why members can report something" description="This list is what a member picks from, and it is the same list moderation filters by.">
        <div className="px-3 py-2">
          <SortableList
            items={movable}
            onReorder={(next) => {
              // Show the new order straight away instead of snapping back until the save lands.
              qc.setQueryData<SafetySettings>(settingsKeys.safety(), (old) => (old ? { ...old, reasons: [...next, ...pinned] } : old));
              saveReasons.mutate([...next, ...pinned], { onSuccess: () => toast({ tone: "success", title: "Order saved", description: "Members see the new order next time they report" }), onError: fail });
            }}
            renderItem={(r, handle) => (
              <div className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-page">
                {handle}
                <span className="flex-1 text-sm text-ink">{r.label}</span>
                <DropdownMenu
                  label={`Actions for ${r.label}`}
                  width={180}
                  triggerClassName="rounded-md p-1 text-ink-muted hover:bg-black/5"
                  trigger={<MoreVertical className="size-4" aria-hidden />}
                  items={[
                    {
                      id: "rename",
                      label: "Rename",
                      icon: <Pencil className="size-4" aria-hidden />,
                      onSelect: () => {
                        setRenaming(r);
                        setLabel(r.label);
                      },
                    },
                  ]}
                />
              </div>
            )}
          />
          {pinned.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-lg px-2 py-2.5">
              <span className="w-4" aria-hidden />
              <span className="flex-1 text-sm text-ink">{r.label}</span>
              <Badge className="border-0 bg-surface-page text-ink-muted">Always last</Badge>
              <DropdownMenu
                label={`Actions for ${r.label}`}
                width={180}
                triggerClassName="rounded-md p-1 text-ink-muted hover:bg-black/5"
                trigger={<MoreVertical className="size-4" aria-hidden />}
                items={[
                  {
                    id: "rename",
                    label: "Rename",
                    icon: <Pencil className="size-4" aria-hidden />,
                    onSelect: () => {
                      setRenaming(r);
                      setLabel(r.label);
                    },
                  },
                ]}
              />
            </div>
          ))}
          <p className="px-2 pb-2 pt-3 text-xs text-ink-subtle">Drag to reorder. Changing a reason here renames it everywhere, including on reports already raised.</p>
        </div>
      </SettingsCard>

      <SettingsCard title="Automatic flagging" description="How hard the system looks for language about harm before putting a post in front of a human.">
        <SettingRow label="Sensitivity" hint={data.sensitivity === "off" ? "Nothing is flagged. Crisis signals stay empty" : "Higher catches more, and is wrong more often"}>
          <Segmented label="Sensitivity" value={data.sensitivity} options={SENSITIVITY} onChange={(sensitivity) => patch({ sensitivity }, `Automatic flagging is ${sensitivity}`)} />
        </SettingRow>
        <SettingRow label="Who gets the alert" hint="Anything flagged goes to this person immediately">
          <div className="w-full sm:w-[300px]">
            <OptionPicker
              label="Who gets the alert"
              value={data.alertAdminId}
              onChange={(alertAdminId) => patch({ alertAdminId }, `Alerts go to ${adminStore.find((a) => a.id === alertAdminId)?.name}`)}
              trigger={alertTo?.name ?? "Pick somebody"}
              menuClassName="w-[280px]"
              align="end"
              searchPlaceholder="Search admins"
              options={adminStore
                .filter((a) => a.role !== "editor")
                .map((a) => ({ value: a.id, label: a.name, description: a.role === "owner" ? "Founder" : ROLE_LABEL[a.role], icon: <Avatar name={a.name} src={a.avatarUrl} className="size-7" /> }))}
            />
          </div>
        </SettingRow>
        <SettingRow label="Also alert Ifedayo" hint="For signals marked needs a human">
          <Switch
            aria-label="Also alert Ifedayo"
            checked={data.alsoAlertOwner}
            disabled={update.isPending}
            onChange={(e) => patch({ alsoAlertOwner: e.target.checked }, e.target.checked ? "Ifedayo gets needs-a-human alerts" : "Ifedayo no longer gets alerts")}
            className="h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6"
          />
        </SettingRow>
      </SettingsCard>

      <DecisionDialog
        open={editing !== null}
        icon={<LifeBuoy className="size-5" aria-hidden />}
        tile="bg-success-soft text-success"
        title={editing?.builtIn ? "Edit the Inside DANG line" : `${editing?.name ? "Edit" : "Add"} a support line for ${editing?.region ?? ""}`}
        description="This is what a moderator sends from a crisis signal. Put in something you have checked yourself today, not something remembered."
        confirmLabel="Save the line"
        confirmDisabled={line.name.trim().length < 2 || line.contact.trim().length < 3}
        loading={saveResource.isPending}
        onCancel={() => setEditing(null)}
        onConfirm={() =>
          editing &&
          saveResource.mutate(
            { id: editing.id, ...line },
            {
              onSuccess: () => {
                toast({ tone: "success", icon: LifeBuoy, title: "Support line saved", description: `${editing.region} · ${line.name.trim()}` });
                setEditing(null);
              },
              onError: fail,
            }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="line-name">What it is called</FieldLabel>
          <Input id="line-name" placeholder="Name of the organisation" value={line.name} onChange={(e) => setLine((l) => ({ ...l, name: e.target.value }))} />
        </div>
        <div>
          <FieldLabel htmlFor="line-contact">How to reach it</FieldLabel>
          <Input id="line-contact" placeholder="Phone number, or a link" value={line.contact} onChange={(e) => setLine((l) => ({ ...l, contact: e.target.value }))} />
        </div>
        <div>
          <FieldLabel htmlFor="line-hours">When it is open</FieldLabel>
          <Input id="line-hours" placeholder="e.g. 24 hours, or 9am to 5pm WAT" value={line.hours} onChange={(e) => setLine((l) => ({ ...l, hours: e.target.value }))} />
        </div>
      </DecisionDialog>

      <DecisionDialog
        open={renaming !== null}
        icon={<Pencil className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title={`Rename ${renaming?.label ?? ""}`}
        description="It changes everywhere: the list members pick from, the moderation filters, and the reports already raised."
        confirmLabel="Rename it"
        confirmDisabled={label.trim().length < 2 || label.trim() === renaming?.label || data.reasons.some((r) => r.id !== renaming?.id && r.label.toLowerCase() === label.trim().toLowerCase())}
        loading={saveReasons.isPending}
        onCancel={() => setRenaming(null)}
        onConfirm={() =>
          renaming &&
          saveReasons.mutate(
            data.reasons.map((r) => (r.id === renaming.id ? { ...r, label: label.trim() } : r)),
            {
              onSuccess: () => {
                toast({ tone: "success", title: "Reason renamed", description: `${renaming.label} is now ${label.trim()}` });
                setRenaming(null);
              },
              onError: fail,
            }
          )
        }
      >
        <div>
          <FieldLabel htmlFor="reason-label">Name</FieldLabel>
          <Input id="reason-label" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
      </DecisionDialog>
    </div>
  );
}
