"use client";

import { CircleCheck, Loader2, User } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/ui/form-field";
import { errorMessage } from "@/services";
import { useAcceptInvite } from "../hooks/use-auth";
import { authButton, EmailInput, IconInput, PasswordInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";
import { ReturnToLogin } from "./return-to-login";

/** The API asks for the authenticator code when two-factor is on. */
const NEEDS_TOTP = /totp|two-factor|two factor|authenticator|mfa/i;
const EMAIL = /^\S+@\S+\.\S+$/;

type Mode = "sign-in" | "create";

/**
 * Opened from the invite email: `/accept-invite?token=…`.
 * The invitee signs in to (or creates) the DANG account for the invited email, the invite is
 * accepted with that member session, then she signs in to the admin panel as usual.
 */
export function AcceptInviteForm({ token }: { token?: string }) {
  const accept = useAcceptInvite();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [totp, setTotp] = useState("");
  const [askTotp, setAskTotp] = useState(false);
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!token)
    return (
      <AuthCard title="This invite link doesn’t work" description="Invite links expire after 7 days, and resending one makes the old link stop working. Ask whoever invited you to send a new one, and use the newest email.">
        <ReturnToLogin />
      </AuthCard>
    );

  if (done)
    return (
      <AuthCard title="You’re on the team" description="Your invite is accepted. Sign in to the admin panel with the same email and password; we’ll email you a code to finish signing in.">
        <div className="space-y-5">
          <CircleCheck className="mx-auto size-12 text-success" aria-hidden />
          <Link href="/login" className={authButton()}>
            Sign in to the admin panel
          </Link>
        </div>
      </AuthCard>
    );

  const errors = {
    email: !EMAIL.test(email.trim()) ? "Enter the email address the invite was sent to." : undefined,
    password: mode === "create" ? (password.length < 8 ? "Use at least 8 characters." : undefined) : !password ? "Enter your password." : undefined,
    name: mode === "create" && name.trim().length < 2 ? "Enter your name." : undefined,
    totp: askTotp && !/^\d{6}$/.test(totp) ? "Enter the 6-digit code from your authenticator app." : undefined,
  };
  const shown = (k: keyof typeof errors) => (tried ? errors[k] : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    setServerError(null);
    if (Object.values(errors).some(Boolean)) return;
    accept.mutate(
      mode === "sign-in"
        ? { mode, inviteToken: token, email: email.trim(), password, totp: askTotp ? totp : undefined }
        : { mode, inviteToken: token, email: email.trim(), password, displayName: name.trim() },
      {
        onSuccess: () => setDone(true),
        onError: (err) => {
          const message = errorMessage(err, "Couldn’t accept the invite. Please try again.");
          if (mode === "sign-in" && NEEDS_TOTP.test(message) && !askTotp) {
            setAskTotp(true);
            setServerError("Two-factor is on for this account. Enter the code from your authenticator app.");
          } else setServerError(message);
        },
      }
    );
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setTried(false);
    setServerError(null);
    setAskTotp(false);
    setTotp("");
  };

  return (
    <AuthCard
      title="Accept your invite"
      description={
        mode === "sign-in"
          ? "You’ve been invited to help run DANG. Sign in with the DANG account for the email this invite was sent to."
          : "Create your DANG account with the email this invite was sent to."
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {mode === "create" && (
          <FormField label="Your name" error={shown("name")}>
            {({ invalid, ...control }) => (
              <IconInput icon={User} invalid={invalid} autoComplete="name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} {...control} />
            )}
          </FormField>
        )}
        <FormField label="Email Address" error={shown("email")}>
          {(control) => <EmailInput autoFocus value={email} onChange={(e) => setEmail(e.target.value)} {...control} />}
        </FormField>
        <FormField label="Password" error={shown("password")} hint={mode === "create" ? "At least 8 characters." : undefined}>
          {(control) => (
            <PasswordInput autoComplete={mode === "create" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} {...control} />
          )}
        </FormField>
        {askTotp && (
          <FormField label="Authenticator code" error={shown("totp")}>
            {({ invalid, ...control }) => (
              <input
                {...control}
                aria-invalid={invalid || undefined}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                placeholder="6-digit code"
                value={totp}
                onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
                className="h-11 w-full rounded-lg border border-line px-3 text-sm tracking-[0.3em] outline-none focus:border-brand-500 aria-[invalid=true]:border-danger"
              />
            )}
          </FormField>
        )}
        <AuthError message={serverError} />
        <button type="submit" disabled={accept.isPending} className={authButton()}>
          {accept.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {mode === "sign-in" ? "Accept invite" : "Create account and accept"}
        </button>
        <p className="text-center text-xs text-ink-subtle">
          {mode === "sign-in" ? "No DANG account yet? " : "Already have a DANG account? "}
          <button type="button" className="font-medium text-brand-500 hover:underline" onClick={() => switchMode(mode === "sign-in" ? "create" : "sign-in")}>
            {mode === "sign-in" ? "Create one" : "Sign in instead"}
          </button>
        </p>
      </form>
    </AuthCard>
  );
}
