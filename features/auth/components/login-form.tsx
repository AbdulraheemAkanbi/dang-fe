"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { errorMessage, tokenStore } from "@/services";
import { useAdminLogin } from "../hooks/use-auth";
import { loginSchema, type LoginValues } from "../schemas/auth.schema";
import { safeNext, useAuthFlowStore } from "../stores/auth-flow-store";
import { authButton, EmailInput } from "./auth-fields";
import { PasswordInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";

/** The API asks for the authenticator code when two-factor is on. */
const NEEDS_TOTP = /totp|two-factor|two factor|authenticator|mfa/i;

/** Sign-in step 1. Step 2 (the emailed code) is /two-step. */
export function LoginForm({ next, passwordChanged }: { next?: string; passwordChanged?: boolean }) {
  const router = useRouter();
  const login = useAdminLogin();
  const startChallenge = useAuthFlowStore((s) => s.startChallenge);
  const [serverError, setServerError] = useState<string | null>(null);
  const [askTotp, setAskTotp] = useState(false);

  // Already signed in (e.g. another tab, or back-button): go straight on.
  useEffect(() => {
    if (tokenStore.hasSession()) router.replace(safeNext(next));
  }, [next, router]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: false, totp: "" },
  });

  const submit = handleSubmit(({ email, password, remember, totp }) => {
    setServerError(null);
    login.mutate(
      { email: email.trim(), password, totp: totp || undefined },
      {
        onSuccess: ({ challengeToken }) => {
          startChallenge({ challengeToken, email: email.trim(), remember, next: safeNext(next), startedAt: Date.now() });
          router.push("/two-step");
        },
        onError: (e) => {
          const message = errorMessage(e);
          if (NEEDS_TOTP.test(message) && !askTotp) {
            setAskTotp(true);
            setServerError("Two-factor is on for this account. Enter the code from your authenticator app.");
          } else setServerError(message);
        },
      }
    );
  });

  return (
    <AuthCard title="Sign In" description="Please enter below details to access the dashboard">
      <form onSubmit={submit} noValidate className="space-y-5">
        {passwordChanged && (
          <p role="status" className="rounded-lg bg-success-soft px-3 py-2 text-xs text-success">
            Password changed. You’ve been signed out everywhere; sign in with your new password.
          </p>
        )}
        <FormField label="Email Address" error={errors.email?.message}>
          {(control) => <EmailInput {...control} {...register("email")} />}
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          {(control) => <PasswordInput autoComplete="current-password" {...control} {...register("password")} />}
        </FormField>
        {askTotp && (
          <FormField label="Authenticator code" error={errors.totp?.message}>
            {({ invalid, ...control }) => (
              <input
                {...control}
                aria-invalid={invalid || undefined}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                placeholder="6-digit code"
                className="h-11 w-full rounded-lg border border-line px-3 text-sm tracking-[0.3em] outline-none focus:border-brand-500 aria-[invalid=true]:border-danger"
                {...register("totp")}
              />
            )}
          </FormField>
        )}
        <div className="flex items-center justify-between gap-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-ink">
            <Checkbox {...register("remember")} />
            Remember Me
          </label>
          <Link href="/forgot-password" className="font-medium text-danger hover:underline">
            Forgot password?
          </Link>
        </div>
        <AuthError message={serverError} />
        <button type="submit" disabled={login.isPending} className={authButton()}>
          {login.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Login
        </button>
      </form>
    </AuthCard>
  );
}
