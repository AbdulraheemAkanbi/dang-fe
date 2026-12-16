"use client";

import { ImageUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/services";
import { useToastStore } from "@/stores/toast-store";
import { useBranding, useUpdateBranding } from "../hooks/use-settings";
import { SettingRow, SettingsCard } from "./shared";

const HEX = /^#[0-9a-f]{6}$/i;
const MAX_IMAGE = 5 * 1024 * 1024;

/** One image slot (logo or app icon): preview, replace, remove. Saves straight away. */
function ImageSetting({ kind, url, square }: { kind: "logo" | "icon"; url?: string; square?: boolean }) {
  const toast = useToastStore((s) => s.push);
  const update = useUpdateBranding();
  const ref = useRef<HTMLInputElement>(null);
  const what = kind === "logo" ? "Logo" : "App icon";
  const save = (value: Blob | null) =>
    update.mutate(
      { [kind]: value },
      {
        onSuccess: () => toast({ tone: "success", title: value ? `${what} updated` : `${what} removed`, description: "Members see it next time the app loads. It is in the audit log." }),
        onError: (e) => toast({ tone: "error", title: "Not saved", description: errorMessage(e, "Couldn’t save that.") }),
      }
    );

  return (
    <div className="flex items-center gap-3">
      <div className={`flex items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-page ${square ? "size-12" : "h-12 w-28"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={what} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-ink-subtle">None</span>}
      </div>
      <Button size="sm" variant="outline" loading={update.isPending} leftIcon={<ImageUp className="size-4" aria-hidden />} onClick={() => ref.current?.click()}>
        {url ? "Replace" : "Upload"}
      </Button>
      {url && (
        <Button size="sm" variant="outline" aria-label={`Remove the ${what.toLowerCase()}`} disabled={update.isPending} onClick={() => save(null)}>
          <Trash2 className="size-4" aria-hidden />
        </Button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > MAX_IMAGE) return toast({ tone: "error", title: "That image is too big", description: "Pick one under 5 MB." });
          save(f);
        }}
      />
    </div>
  );
}

/** Primary colour, logo and app icon (`/admin/settings/branding`). */
export function BrandingCard() {
  const toast = useToastStore((s) => s.push);
  const { data, error } = useBranding();
  const update = useUpdateBranding();
  const [draft, setDraft] = useState<string | null>(null);
  const color = draft ?? data?.primaryColor ?? "";
  const valid = HEX.test(color);

  const saveColor = () => {
    if (!data || !valid || color.toLowerCase() === data.primaryColor.toLowerCase()) return setDraft(null);
    update.mutate(
      { primaryColor: color.toLowerCase() },
      {
        onSuccess: () => {
          setDraft(null);
          toast({ tone: "success", title: "Colour updated", description: "Buttons and highlights in the app use it. It is in the audit log." });
        },
        onError: (e) => toast({ tone: "error", title: "Not saved", description: errorMessage(e, "Couldn’t save that.") }),
      }
    );
  };

  return (
    <SettingsCard title="Branding" description="How the app looks to members: the main colour, the logo in the header and the icon on their phone.">
      {error && !data ? (
        <p className="px-5 py-4 text-sm text-ink-muted">{errorMessage(error, "Couldn’t load branding.")}</p>
      ) : !data ? (
        <div className="px-5 py-4">
          <Skeleton className="h-28 w-full" />
        </div>
      ) : (
        <>
          <SettingRow label="Primary colour" hint="Hex, like #7C3AED" htmlFor="brand-color">
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick a colour"
                value={valid ? color : data.primaryColor}
                onChange={(e) => setDraft(e.target.value)}
                className="size-10 cursor-pointer rounded-lg border border-line bg-white p-1"
              />
              <Input
                id="brand-color"
                className="h-10 w-32 font-mono uppercase"
                value={color}
                onChange={(e) => setDraft(e.target.value.trim())}
                onBlur={saveColor}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveColor();
                  if (e.key === "Escape") setDraft(null);
                }}
              />
              {draft !== null && (
                <Button size="sm" variant="dark" loading={update.isPending} disabled={!valid} onClick={saveColor}>
                  Save
                </Button>
              )}
            </div>
          </SettingRow>
          {!valid && draft !== null && <p className="-mt-2 px-5 pb-3 text-xs text-danger">Use # and six characters, like #7C3AED.</p>}
          <SettingRow label="Logo" hint="Shown in the app header. PNG, JPG, SVG or WebP, under 5 MB">
            <ImageSetting kind="logo" url={data.logoUrl} />
          </SettingRow>
          <SettingRow label="App icon" hint="Square, at least 512 × 512">
            <ImageSetting kind="icon" url={data.iconUrl} square />
          </SettingRow>
        </>
      )}
    </SettingsCard>
  );
}
