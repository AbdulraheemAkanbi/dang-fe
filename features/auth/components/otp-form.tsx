"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { OTP_LENGTH, otpSchema, type OtpValues } from "../schemas/auth.schema";
import { authButton } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";
import { OtpInput } from "./otp-input";
import { ResendCode } from "./resend-code";

interface OtpFormProps {
  title: string;
  description: ReactNode;
  submitLabel: string;
  pending: boolean;
  /** Resolve on success; reject with an Error whose message is shown inline. */
  onVerify: (code: string) => Promise<unknown>;
  onResend: () => Promise<unknown>;
}

/** Shared body of the "Email OTP Verification" and "2 Step Verification" screens. */
export function OtpForm({ title, description, submitLabel, pending, onVerify, onResend }: OtpFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<OtpValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { code: "" },
  });

  const submit = handleSubmit(async ({ code }) => {
    setServerError(null);
    try {
      await onVerify(code);
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Verification failed. Try again.");
      setValue("code", "");
    }
  });

  const error = errors.code?.message ?? serverError;

  return (
    <AuthCard title={title} description={description}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <Controller
          control={control}
          name="code"
          render={({ field }) => (
            <OtpInput
              length={OTP_LENGTH}
              value={field.value}
              onChange={(v) => {
                setServerError(null);
                field.onChange(v);
              }}
              invalid={Boolean(error)}
              disabled={pending}
              autoFocus
            />
          )}
        />
        <ResendCode onResend={onResend} />
        <AuthError message={error ?? null} />
        <button type="submit" disabled={pending} className={authButton()}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {submitLabel}
        </button>
      </form>
    </AuthCard>
  );
}
