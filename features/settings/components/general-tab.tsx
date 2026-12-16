"use client";

import { FileText, MessageCircle, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DecisionDialog, FieldLabel } from "@/components/ui/decision-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { OptionPicker } from "@/components/ui/option-picker";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToastStore } from "@/stores/toast-store";
import { errorMessage, type HomeTab, type UpdateGeneralInput } from "@/services";
import { TIMEZONES } from "../data/mock";
import { useGeneralSettings, useUpdateGeneral } from "../hooks/use-settings";
import { BrandingCard } from "./branding-card";
import { dateLong, LoadError, SettingRow, SettingsCard } from "./shared";

const OPENING_TABS: ReadonlyArray<{ value: HomeTab; label: string; description: string }> = [
  { value: "HUB", label: "Dang Hub", description: "Founder content and the daily check in" },
  { value: "FOR_YOU", label: "For you", description: "A picked feed" },
  { value: "FOLLOWING", label: "Following", description: "Only people she follows" },
];

type TextKey = "communityName" | "tagline" | "supportEmail";

/** Text setting that saves when you leave the field (or press Enter). */
function TextSetting({ field, value, type = "text", onSave }: { field: TextKey; value: string; type?: string; onSave: (key: TextKey, v: string) => Promise<string | null> }) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const commit = async () => {
    if (draft.trim() === value) return setDraft(value);
    const problem = await onSave(field, draft.trim());
    setError(problem ?? "");
  };
  return (
    <div className="w-full sm:w-[340px]">
      <Input
        id={`set-${field}`}
        type={type}
        value={draft}
        invalid={Boolean(error)}
        onChange={(e) => {
          setDraft(e.target.value);
          setError("");
        }}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(value);
            setError("");
          }
        }}
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function GeneralTab() {
  const toast = useToastStore((s) => s.push);
  const { data, error } = useGeneralSettings();
  const update = useUpdateGeneral();
  const [editing, setEditing] = useState<"welcome" | "guidelines" | null>(null);
  const [welcome, setWelcome] = useState("");
  const [guidelines, setGuidelines] = useState("");

  if (error && !data) return <LoadError error={error} what="the general settings" />;
  if (!data)
    return (
      <div className="space-y-6">
        <Skeleton className="h-80 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    );

  const save = async (patch: UpdateGeneralInput, what: string): Promise<string | null> => {
    try {
      await update.mutateAsync(patch);
      toast({ tone: "success", title: "Saved", description: `${what} updated. It is in the audit log.` });
      return null;
    } catch (e) {
      const msg = errorMessage(e, "Couldn’t save that.");
      toast({ tone: "error", title: "Not saved", description: msg });
      return msg;
    }
  };
  const tz = TIMEZONES.find((t) => t.value === data.homeTimezone);
  const LABEL: Record<TextKey, string> = { communityName: "Community name", tagline: "One line description", supportEmail: "Support email" };
  const saveText = (key: TextKey, v: string) => save({ [key]: v }, LABEL[key]);

  return (
    <div className="space-y-6">
      <SettingsCard title="The community" description="Names and contact details members can see.">
        <SettingRow label="Community name" hint="Shown in the app header and on every email" htmlFor="set-communityName">
          <TextSetting key={data.communityName} field="communityName" value={data.communityName} onSave={saveText} />
        </SettingRow>
        <SettingRow label="One line description" hint="Under the name on the sign up screen" htmlFor="set-tagline">
          <TextSetting key={data.tagline} field="tagline" value={data.tagline} onSave={saveText} />
        </SettingRow>
        <SettingRow label="Support email" hint="Where Contact support lands when nobody is in the queue" htmlFor="set-supportEmail">
          <TextSetting key={data.supportEmail} field="supportEmail" type="email" value={data.supportEmail} onSave={saveText} />
        </SettingRow>
        <SettingRow label="Home time zone" hint="Everything scheduled is written against this">
          <div className="w-full sm:w-[340px]">
            <OptionPicker
              label="Home time zone"
              value={data.homeTimezone}
              onChange={(homeTimezone) => void save({ homeTimezone }, "Home time zone")}
              trigger={tz ? `${tz.label}, ${tz.offset}` : data.homeTimezone}
              menuClassName="w-[300px]"
              align="end"
              searchPlaceholder="Search time zones"
              options={TIMEZONES.map((t) => ({ value: t.value, label: t.label, description: `${t.offset} · ${t.places}` }))}
            />
          </div>
        </SettingRow>
      </SettingsCard>

      <BrandingCard />
      <SettingsCard title="What a new member lands on" description="The first thing somebody sees after they finish onboarding.">
        <SettingRow label="Opening tab" hint="Dang Hub, For you or Following">
          <div className="w-full sm:w-[340px]">
            <OptionPicker
              label="Opening tab"
              value={data.defaultHomeTab}
              onChange={(defaultHomeTab) => void save({ defaultHomeTab }, "Opening tab")}
              menuClassName="w-[300px]"
              align="end"
              options={OPENING_TABS.map((t) => ({ value: t.value, label: t.label, description: t.description }))}
            />
          </div>
        </SettingRow>
        <SettingRow label="Welcome message" hint="Sent once, from Ifedayo, an hour after they join">
          <Button
            variant="outline"
            onClick={() => {
              setWelcome(data.welcomeMessage);
              setEditing("welcome");
            }}
          >
            Edit the message
          </Button>
        </SettingRow>
        <SettingRow label="Show the tooltips tour" hint="The three tooltips on first open">
          <Switch
            aria-label="Show the tooltips tour"
            checked={data.tooltipsTourEnabled}
            disabled={update.isPending}
            onChange={(e) => void save({ tooltipsTourEnabled: e.target.checked }, "Tooltips tour")}
            className="h-7 w-12 [&>input:checked~span:last-child]:translate-x-5 [&>span:last-child]:size-6"
          />
        </SettingRow>
      </SettingsCard>

      <SettingsCard title="Community guidelines" description="The rules members agree to, and the ones moderation is measured against.">
        <div className="p-4">
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface-page px-4 py-3">
            <FileText className="size-5 shrink-0 text-brand-500" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">DANG Community Guidelines</p>
              <p className="text-xs text-ink-subtle">
                {data.guidelinesUpdatedAt
                  ? `Last updated ${dateLong(data.guidelinesUpdatedAt)}${data.guidelinesUpdatedBy ? ` by ${data.guidelinesUpdatedBy.name}` : ""} · members accepted at sign up`
                  : "Members accepted these at sign up"}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setGuidelines(data.guidelines);
                setEditing("guidelines");
              }}
            >
              Edit
            </Button>
          </div>
        </div>
      </SettingsCard>

      <DecisionDialog
        open={editing === "welcome"}
        icon={<MessageCircle className="size-5" aria-hidden />}
        tile="bg-brand-50 text-brand-500"
        title="Edit the welcome message"
        description="Every new member gets this once, from Ifedayo, an hour after they join. Members who already joined are not sent it again."
        confirmLabel="Save the message"
        confirmDisabled={welcome.trim().length < 10 || welcome.trim() === data.welcomeMessage}
        loading={update.isPending}
        onCancel={() => setEditing(null)}
        onConfirm={() => void save({ welcomeMessage: welcome.trim() }, "Welcome message").then((err) => !err && setEditing(null))}
      >
        <div>
          <FieldLabel htmlFor="set-welcome">Message</FieldLabel>
          <Textarea id="set-welcome" rows={6} value={welcome} onChange={(e) => setWelcome(e.target.value)} />
        </div>
      </DecisionDialog>

      <Dialog open={editing === "guidelines"} onClose={() => setEditing(null)} label="Edit the community guidelines" placement="center" className="w-full max-w-[720px]">
        <div className="flex items-start justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="font-heading text-xl font-medium">DANG Community Guidelines</h2>
            <p className="text-xs text-ink-muted">Members see the new version straight away. They are not asked to accept it again.</p>
          </div>
          <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="rounded-md p-1 hover:bg-black/5">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-6">
          {editing === "guidelines" && <RichTextEditor label="Community guidelines" value={guidelines} onChange={setGuidelines} contentClassName="min-h-[280px]" />}
        </div>
        <div className="flex justify-end gap-3 border-t border-line px-6 py-4">
          <Button variant="outline" size="lg" onClick={() => setEditing(null)}>
            Cancel
          </Button>
          <Button
            variant="dark"
            size="lg"
            loading={update.isPending}
            disabled={!guidelines || guidelines === data.guidelines}
            onClick={() => void save({ guidelines }, "Community guidelines").then((err) => !err && setEditing(null))}
          >
            Publish the guidelines
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
