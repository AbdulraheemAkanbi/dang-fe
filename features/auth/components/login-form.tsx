"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { useLogin } from "../hooks/use-auth";
import { loginSchema, type LoginValues } from "../schemas/auth.schema";
import { useAuthFlowStore } from "../stores/auth-flow-store";
import { authButton, EmailInput, PasswordInput } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";

export function LoginForm() {
  const router = useRouter();
  const login = useLogin();
  const setTwoStepEmail = useAuthFlowStore((s) => s.setTwoStepEmail);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: false },
  });

  const submit = handleSubmit((values) => {
    setServerError(null);
    login.mutate(values, {
      onSuccess: (result) => {
        if (result.requiresTwoStep) {
          setTwoStepEmail(result.maskedEmail);
          router.push("/two-step");
        } else router.push("/dashboard");
      },
      onError: (e) => setServerError(e.message || "Something went wrong. Please try again."),
    });
  });

  return (
    <AuthCard title="Sign In" description="Please enter below details to access the dashboard">
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormField label="Email Address" error={errors.email?.message}>
          {(control) => <EmailInput {...control} {...register("email")} />}
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          {(control) => (
            <PasswordInput autoComplete="current-password" {...control} {...register("password")} />
          )}
        </FormField>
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
