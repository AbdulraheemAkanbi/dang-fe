"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthFlowStore } from "../stores/auth-flow-store";
import { useResendCode, useVerifyResetCode, useVerifyTwoStep } from "../hooks/use-auth";
import { OtpForm } from "./otp-form";

/** Step 2 of password reset: confirm the code emailed to the admin. */
export function VerifyEmailForm() {
  const router = useRouter();
  const email = useAuthFlowStore((s) => s.resetEmail);
  const setResetToken = useAuthFlowStore((s) => s.setResetToken);
  const verify = useVerifyResetCode();
  const resend = useResendCode();

  return (
    <OtpForm
      title="Email OTP Verification"
      description={
        <>
          We sent a code to <span className="text-ink-muted">{email ?? "your email address"}</span>
        </>
      }
      submitLabel="Verify & Proceed"
      pending={verify.isPending}
      onVerify={async (code) => {
        const { resetToken } = await verify.mutateAsync({ email: email ?? "", code });
        setResetToken(resetToken);
        router.push("/reset-password");
      }}
      onResend={() => resend.mutateAsync({ purpose: "reset", email: email ?? undefined })}
    />
  );
}

/** Second factor after a successful password login. */
export function TwoStepForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const maskedEmail = useAuthFlowStore((s) => s.twoStepEmail);
  const clear = useAuthFlowStore((s) => s.clear);
  const verify = useVerifyTwoStep();
  const resend = useResendCode();

  return (
    <OtpForm
      title="2 Step Verification"
      description={
        <>
          Please enter the OTP received to confirm your account ownership. A code has been sent to{" "}
          <span className="text-ink-muted">{maskedEmail ?? "your email address"}</span>
        </>
      }
      submitLabel="Submit"
      pending={verify.isPending}
      onVerify={async (code) => {
        await verify.mutateAsync(code);
        clear();
        queryClient.clear();
        router.replace("/dashboard");
      }}
      onResend={() => resend.mutateAsync({ purpose: "two-step" })}
    />
  );
}
