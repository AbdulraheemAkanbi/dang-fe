"use client";

import { Download, Lock, LogOut, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatDayMonthYear } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { useNotificationPreferences, useUpdateNotificationPreferences } from "../hooks/use-notifications";
import type { NotificationPreferences } from "../types";
import { NotificationsHeader } from "./notifications-header";

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="rounded-2xl px-5 py-6 sm:px-8">
      <h2 className="text-xl font-medium">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      <div className="mt-4 divide-y divide-line">{children}</div>
    </Card>
  );
}

function Row({
  icon: Icon,
  title,
  caption,
  control,
  titleId,
}: {
  icon?: LucideIcon;
  title: string;
  caption: string;
  control: ReactNode;
  titleId?: string;
}) {
  return (
    <div className="flex items-center gap-4 py-4">
      {Icon && (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p id={titleId} className="text-[15px] text-ink">
          {title}
        </p>
        <p className="mt-0.5 text-sm text-ink-subtle">{caption}</p>
      </div>
      {control}
    </div>
  );
}

function PrefSwitch({
  prefs,
  field,
  labelId,
}: {
  prefs: NotificationPreferences;
  field: "emailDayBefore" | "smsTwoHoursBefore" | "twoStepSignIn";
  labelId: string;
}) {
  const push = useToastStore((s) => s.push);
  const update = useUpdateNotificationPreferences();
  return (
    <Switch
      aria-labelledby={labelId}
      checked={prefs[field]}
      className="h-7 w-12 [&>span:last-child]:size-6 [&>input:checked~span:last-child]:translate-x-5"
      onChange={(e) =>
        update.mutate({ [field]: e.target.checked }, { onError: () => push({ tone: "error", title: "Couldn't save that setting" }) })
      }
    />
  );
}

export function NotificationSettingsScreen() {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const update = useUpdateNotificationPreferences();
  const { data: prefs, isLoading } = useNotificationPreferences();
  const [closing, setClosing] = useState(false);

  return (
    <div className="space-y-5">
      <NotificationsHeader backHref="/notifications" />

      {isLoading || !prefs ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56 rounded-2xl" />)
      ) : (
        <>
          <Section title="Reminders" description="Choose how we remind you about notifications.">
            <Row
              titleId="pref-email"
              title="Email the day before"
              caption={prefs.reminderEmail}
              control={<PrefSwitch prefs={prefs} field="emailDayBefore" labelId="pref-email" />}
            />
            <Row
              titleId="pref-sms"
              title="Text message 2 hours before"
              caption={prefs.reminderPhone}
              control={<PrefSwitch prefs={prefs} field="smsTwoHoursBefore" labelId="pref-sms" />}
            />
          </Section>

          <Section title="Sign-in and security">
            <Row
              icon={Lock}
              title="Password"
              caption={`Last changed ${formatDayMonthYear(prefs.passwordChangedAt)}`}
              control={
                <LinkButton href="/forgot-password" variant="outline">
                  Change
                </LinkButton>
              }
            />
            <Row
              icon={ShieldCheck}
              titleId="pref-two-step"
              title="Two-step sign-in"
              caption="Get a code by text when you log in"
              control={<PrefSwitch prefs={prefs} field="twoStepSignIn" labelId="pref-two-step" />}
            />
            <Row
              icon={UserRound}
              title="Google sign-in"
              caption={prefs.googleConnected ? "Connected" : "Not connected"}
              control={
                <Button
                  variant="outline"
                  loading={update.isPending && update.variables?.googleConnected !== undefined}
                  onClick={() =>
                    update.mutate(
                      { googleConnected: !prefs.googleConnected },
                      {
                        onSuccess: (p) =>
                          push({ tone: "success", title: p.googleConnected ? "Google account connected" : "Google account disconnected" }),
                      }
                    )
                  }
                >
                  {prefs.googleConnected ? "Disconnect" : "Connect"}
                </Button>
              }
            />
          </Section>

          <Section title="Privacy and data">
            <Row
              icon={Download}
              title="Download my data"
              caption="A copy of your profile, visits and record"
              control={
                <Button
                  variant="outline"
                  onClick={() =>
                    push({ tone: "success", title: "Data export requested", description: "We'll email you a download link shortly." })
                  }
                >
                  Request
                </Button>
              }
            />
            <Row
              icon={LogOut}
              title="Log out"
              caption="Sign out on this device"
              control={
                <LinkButton href="/sign-in" variant="outline">
                  Log out
                </LinkButton>
              }
            />
            <div className="flex items-center gap-4 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] text-danger">Close my account</p>
                <p className="mt-0.5 text-sm text-ink-subtle">Your record is kept by DANG as the law requires.</p>
              </div>
              <Button variant="outline-danger" onClick={() => setClosing(true)}>
                Close account
              </Button>
            </div>
          </Section>
        </>
      )}

      <ConfirmDialog
        open={closing}
        title="Close your account?"
        description="You'll be signed out and lose access to the DANG admin. Your record is kept as the law requires."
        confirmLabel="Close account"
        onCancel={() => setClosing(false)}
        onConfirm={() => {
          setClosing(false);
          push({ tone: "success", title: "Account closure requested" });
          router.push("/sign-in");
        }}
      />
    </div>
  );
}
