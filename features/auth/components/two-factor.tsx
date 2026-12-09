"use client";

import { Check, Copy, ShieldAlert } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, type MfaSetup } from "@/services";
import { useToastStore } from "@/stores/toast-store";
import { useUiStore } from "@/stores/ui-store";
import { useDisableMfa, useEnableMfa, useSetupMfa } from "../hooks/use-auth";
import { OtpInput } from "./otp-input";

const isCode = (v: string) => /^\d{6}$/.test(v);

/** "JBSW Y3DP EHPK …": easier to read and type than one long run. */
const grouped = (secret: string) => secret.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();

/**
 * Turning two-factor on, inline in the profile dialog:
 * password → scan the QR code (or type the key) → the first code from the app.
 * The secret only lives in this component's state and is dropped when it closes.
 */
export function TwoFactorSetup({ onDone }: { onDone: () => void }) {
  const toast = useToastStore((s) => s.push);
  const setup = useSetupMfa();
  const enable = useEnableMfa();
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState<MfaSetup | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  if (!secret)
    return (
      <form
        className="mt-4 space-y-3 border-t border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          setup.mutate(password, { onSuccess: (s) => setSecret(s) });
        }}
      >
        <p className="text-xs leading-5 text-ink-muted">
          You’ll need an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password. Enter your password to start.
        </p>
        <Input
          type="password"
          aria-label="Current password"
          placeholder="Current password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          invalid={setup.isError}
          autoFocus
        />
        {setup.isError && <p className="text-xs text-danger">{errorMessage(setup.error)}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" size="sm" loading={setup.isPending} disabled={!password}>
            Continue
          </Button>
        </div>
      </form>
    );

  return (
    <form
      className="mt-4 space-y-4 border-t border-line pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        enable.mutate(code, {
          onSuccess: (enabled) => {
            if (!enabled) return;
            toast({ tone: "success", title: "Two-factor is on", description: "You’ll enter a code from your app when you sign in and before sensitive actions." });
            onDone();
          },
          onError: () => setCode(""),
        });
      }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="shrink-0 self-center rounded-lg border border-line bg-white p-2.5 sm:self-start">
          <QRCodeSVG value={secret.otpauthUrl} size={136} marginSize={0} title="QR code for your authenticator app" />
        </div>
        <div className="min-w-0 space-y-2 text-xs leading-5 text-ink-muted">
          <p>
            <span className="font-medium text-ink">1.</span> Scan this code with your authenticator app.
          </p>
          <p>Can’t scan it? Choose “enter a setup key” in the app and type this key:</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 break-all rounded-md bg-surface-page px-2 py-1 font-mono text-[12px] text-ink">{grouped(secret.secret)}</code>
            <button
              type="button"
              aria-label="Copy the setup key"
              className="shrink-0 rounded-md p-1.5 text-ink-subtle hover:bg-surface-page hover:text-ink"
              onClick={() => {
                void navigator.clipboard.writeText(secret.secret).then(() => setCopied(true));
              }}
            >
              {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            </button>
          </div>
          <p>
            <span className="font-medium text-ink">2.</span> Enter the 6-digit code the app shows.
          </p>
        </div>
      </div>
      <OtpInput length={6} value={code} onChange={setCode} invalid={enable.isError} autoFocus />
      {enable.isError && <p className="text-center text-xs text-danger">{errorMessage(enable.error)}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={enable.isPending} disabled={!isCode(code)}>
          Turn on two-factor
        </Button>
      </div>
    </form>
  );
}

/** Turning two-factor off needs a current code from the app. */
export function TwoFactorDisable({ onDone }: { onDone: () => void }) {
  const toast = useToastStore((s) => s.push);
  const disable = useDisableMfa();
  const [code, setCode] = useState("");
  return (
    <form
      className="mt-4 space-y-3 border-t border-line pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        disable.mutate(code, {
          onSuccess: () => {
            toast({ tone: "success", title: "Two-factor is off", description: "Sign-in now needs only your password and the emailed code." });
            onDone();
          },
          onError: () => setCode(""),
        });
      }}
    >
      <p className="text-xs leading-5 text-ink-muted">
        Enter a code from your authenticator app to turn two-factor off. You won’t be able to unmask anonymous members until you turn it back on.
      </p>
      <OtpInput length={6} value={code} onChange={setCode} invalid={disable.isError} autoFocus />
      {disable.isError && <p className="text-center text-xs text-danger">{errorMessage(disable.error)}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" size="sm" loading={disable.isPending} disabled={!isCode(code)}>
          Turn off two-factor
        </Button>
      </div>
    </form>
  );
}

/**
 * The authenticator code asked for inside a sensitive-action dialog (unmasking).
 * The dialog trades it for an `mfaToken` with `useVerifyMfa` when it confirms.
 */
export function AuthenticatorCodeField({ id, value, onChange, error }: { id: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        Code from your authenticator app
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="6-digit code"
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-11 w-full rounded-lg border border-line px-3 text-sm tracking-[0.3em] outline-none focus:border-brand-500 aria-[invalid=true]:border-danger"
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shown instead of the code field when the admin hasn't turned two-factor on. */
export function TwoFactorRequired({ canEnrol, onOpenProfile }: { canEnrol: boolean; onOpenProfile?: () => void }) {
  const openProfile = useUiStore((s) => s.openProfile);
  return (
    <div className="flex gap-3 rounded-lg border border-line bg-surface-page p-3.5">
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden />
      <div className="text-xs leading-5 text-ink-muted">
        <p className="text-sm font-medium text-ink">Two-factor needs to be on</p>
        {canEnrol ? (
          <>
            <p className="mt-0.5">Unmasking asks for a code from your authenticator app. Turn two-factor on in your account first.</p>
            <button
              type="button"
              className="mt-1.5 font-medium text-brand-500 hover:underline"
              onClick={() => {
                onOpenProfile?.();
                openProfile("account");
              }}
            >
              Turn on two-factor
            </button>
          </>
        ) : (
          <p className="mt-0.5">Only the Owner and Admins can unmask, and they need two-factor on.</p>
        )}
      </div>
    </div>
  );
}
