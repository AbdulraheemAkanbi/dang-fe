"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/ui/form-field";
import { errorMessage, tokenStore } from "@/services";
import { useAdminLogout, useChangePasswordAndSignOut, useCurrentAdmin, useSession } from "../hooks/use-auth";
import { changePasswordSchema, type ChangePasswordValues } from "../schemas/auth.schema";
import { authButton, PasswordInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";

/**
 * "Choose a new password": shown right after signing in with the temporary password from an
 * invite (`mustChangePassword`). The API signs the account out everywhere once it changes, so
 * she signs in again with the new one.
 */
export function ChangePasswordForm() {
  const router = useRouter();
  const signedIn = useSession();
  const admin = useCurrentAdmin().data;
  const change = useChangePasswordAndSignOut();
  const logout = useAdminLogout();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  // Nobody signed in: start at sign-in. Nothing to change: carry on to the dashboard.
  useEffect(() => {
    if (change.isSuccess || logout.isPending) return;
    if (!tokenStore.hasSession()) router.replace("/sign-in");
    else if (admin && !admin.mustChangePassword) router.replace("/dashboard");
  }, [signedIn, admin, change.isSuccess, logout.isPending, router]);

  const submit = handleSubmit(({ currentPassword, password }) => {
    setServerError(null);
    change.mutate(
      { currentPassword, newPassword: password },
      {
        onSuccess: () => router.replace("/sign-in?changed=1"),
        onError: (e) => setServerError(errorMessage(e, "Couldn’t change your password. Please try again.")),
      }
    );
  });

  return (
    <AuthCard
      title="Choose a new password"
      description="You signed in with the temporary password from your invite email. Choose your own to continue; you’ll then sign in again with it."
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormField label="Temporary password" error={errors.currentPassword?.message}>
          {(control) => <PasswordInput autoComplete="current-password" autoFocus {...control} {...register("currentPassword")} />}
        </FormField>
        <FormField label="New password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
          {(control) => <PasswordInput autoComplete="new-password" {...control} {...register("password")} />}
        </FormField>
        <FormField label="Confirm new password" error={errors.confirmPassword?.message}>
          {(control) => <PasswordInput autoComplete="new-password" {...control} {...register("confirmPassword")} />}
        </FormField>
        <AuthError message={serverError} />
        <button type="submit" disabled={change.isPending} className={authButton()}>
          {change.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Save password
        </button>
        <p className="text-center text-xs text-ink-subtle">
          Not you?{" "}
          <button
            type="button"
            className="font-medium text-brand-500 hover:underline"
            onClick={() => logout.mutate(false, { onSettled: () => router.replace("/sign-in") })}
          >
            Sign out
          </button>
        </p>
      </form>
    </AuthCard>
  );
}
