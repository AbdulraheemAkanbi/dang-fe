"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CircleCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { errorMessage } from "@/services";
import { FormField } from "@/components/ui/form-field";
import { useResetPassword } from "../hooks/use-auth";
import { resetPasswordSchema, type ResetPasswordValues } from "../schemas/auth.schema";
import { useAuthFlowHydrated, useAuthFlowStore } from "../stores/auth-flow-store";
import { authButton, PasswordInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";
import { ReturnToLogin } from "./return-to-login";

/** Last step of "Forgot password": the email and the checked code come from the steps before. */
export function ResetPasswordForm() {
  const router = useRouter();
  const hydrated = useAuthFlowHydrated();
  const email = useAuthFlowStore((s) => s.resetEmail);
  const code = useAuthFlowStore((s) => s.resetCode);
  const clear = useAuthFlowStore((s) => s.clear);
  const reset = useResetPassword();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const submit = handleSubmit(({ password }) => {
    setServerError(null);
    if (!email || !code) return;
    reset.mutate(
      { email, code, newPassword: password },
      {
        onSuccess: () => {
          clear();
          router.replace("/reset-success");
        },
        onError: (e) => setServerError(errorMessage(e, "Couldn’t reset your password. Please try again.")),
      }
    );
  });

  if (!hydrated) return null;

  // Opened directly, or after a reload (the code is kept in memory only).
  if (!email || !code)
    return (
      <AuthCard title="Start again" description="To choose a new password, ask for a code first. Codes are emailed and expire soon.">
        <div className="space-y-5">
          <Link href="/forgot-password" className={authButton()}>
            Send me a code
          </Link>
          <ReturnToLogin />
        </div>
      </AuthCard>
    );

  return (
    <AuthCard
      title="Reset Password"
      description="Your new password must be different from previous used passwords."
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormField label="Password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
          {(control) => (
            <PasswordInput autoComplete="new-password" autoFocus {...control} {...register("password")} />
          )}
        </FormField>
        <FormField label="Confirm Password" error={errors.confirmPassword?.message}>
          {(control) => (
            <PasswordInput autoComplete="new-password" {...control} {...register("confirmPassword")} />
          )}
        </FormField>
        <AuthError message={serverError} />
        <button type="submit" disabled={reset.isPending} className={authButton()}>
          {reset.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Submit
        </button>
        <ReturnToLogin />
      </form>
    </AuthCard>
  );
}

export function ResetSuccessCard() {
  return (
    <section className="rounded-2xl border border-line bg-white px-6 py-8 text-center sm:px-7">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success text-white">
        <CircleCheck className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-ink">Success</h1>
      <p className="mt-1.5 text-xs text-ink-subtle">Your new password has been successfully saved.</p>
      <Link href="/sign-in" className={authButton({ className: "mt-6" })}>
        Back to Login
      </Link>
    </section>
  );
}

/** After "Forgot password" is sent: "Reset Password" goes on to the code screen. */
export function EmailSentCard() {
  const router = useRouter();
  const hydrated = useAuthFlowHydrated();
  const email = useAuthFlowStore((s) => s.resetEmail);

  // Nothing was requested in this tab: start from "Forgot password".
  useEffect(() => {
    if (hydrated && !email) router.replace("/forgot-password");
  }, [hydrated, email, router]);

  if (!hydrated || !email) return null;

  return (
    <section className="rounded-2xl border border-line bg-white px-6 py-8 text-center sm:px-7">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success text-white">
        <Check className="size-6" strokeWidth={2.5} aria-hidden />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-ink">Email Sent!</h1>
      <p className="mt-1.5 text-xs text-ink-subtle">Check your email &amp; change your password</p>
      <Link href="/verify-email" className={authButton({ className: "mt-6" })}>
        Reset Password
      </Link>
    </section>
  );
}
