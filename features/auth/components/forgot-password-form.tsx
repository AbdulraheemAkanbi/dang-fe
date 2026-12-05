"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { errorMessage } from "@/services";
import { FormField } from "@/components/ui/form-field";
import { useRequestPasswordReset } from "../hooks/use-auth";
import { forgotPasswordSchema, type ForgotPasswordValues } from "../schemas/auth.schema";
import { useAuthFlowStore } from "../stores/auth-flow-store";
import { authButton, EmailInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";
import { ReturnToLogin } from "./return-to-login";

export function ForgotPasswordForm() {
  const router = useRouter();
  const request = useRequestPasswordReset();
  const setResetEmail = useAuthFlowStore((s) => s.setResetEmail);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const submit = handleSubmit(({ email }) => {
    setServerError(null);
    request.mutate(email, {
      onSuccess: () => {
        setResetEmail(email);
        router.push("/verify-email");
      },
      onError: (e) => setServerError(errorMessage(e)),
    });
  });

  return (
    <AuthCard title="Forgot Password" description="No worries, we'll email you a link to reset it">
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormField label="Email Address" error={errors.email?.message}>
          {(control) => <EmailInput autoFocus {...control} {...register("email")} />}
        </FormField>
        <AuthError message={serverError} />
        <button type="submit" disabled={request.isPending} className={authButton()}>
          {request.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Submit
        </button>
        <ReturnToLogin />
      </form>
    </AuthCard>
  );
}
