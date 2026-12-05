"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { errorMessage } from "@/services";
import { FormField } from "@/components/ui/form-field";
import { useResetPassword } from "../hooks/use-auth";
import { resetPasswordSchema, type ResetPasswordValues } from "../schemas/auth.schema";
import { authButton, PasswordInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";
import { ReturnToLogin } from "./return-to-login";

/** Opened from the emailed link: `/reset-password?token=…`. */
export function ResetPasswordForm({ token }: { token?: string }) {
  const router = useRouter();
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
    if (!token) return;
    reset.mutate(
      { token, newPassword: password },
      {
        onSuccess: () => router.replace("/reset-success"),
        onError: (e) => setServerError(errorMessage(e, "Couldn’t reset your password. Please try again.")),
      }
    );
  });

  if (!token)
    return (
      <AuthCard title="This link doesn’t work" description="Reset links work once and expire. Ask for a new one and use the newest email.">
        <div className="space-y-5">
          <Link href="/forgot-password" className={authButton()}>
            Send a new link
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
      <Link href="/login" className={authButton({ className: "mt-6" })}>
        Back to Login
      </Link>
    </section>
  );
}
