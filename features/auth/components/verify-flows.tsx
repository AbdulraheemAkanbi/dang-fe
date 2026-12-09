"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { errorMessage } from "@/services";
import { useCheckResetCode, useRequestPasswordReset, useResendLoginCode, useVerifyLoginCode } from "../hooks/use-auth";
import { CHALLENGE_TTL_MS, useAuthFlowHydrated, useAuthFlowStore } from "../stores/auth-flow-store";
import { OtpForm } from "./otp-form";

/** "jane.doe@example.com" -> "******doe@example.com" */
function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const visible = local.slice(-3);
  return `${"*".repeat(Math.max(3, local.length - visible.length))}${visible}@${domain}`;
}

/** Sign-in step 2: the 6-digit code emailed after the password. */
export function TwoStepForm() {
  const router = useRouter();
  const hydrated = useAuthFlowHydrated();
  const challenge = useAuthFlowStore((s) => s.challenge);
  const replaceChallengeToken = useAuthFlowStore((s) => s.replaceChallengeToken);
  const clear = useAuthFlowStore((s) => s.clear);
  const verify = useVerifyLoginCode();
  const resend = useResendLoginCode();
  /** Set once the code is accepted, so clearing the challenge doesn't bounce back to /sign-in. */
  const signedIn = useRef(false);

  // No sign-in in progress (or it is older than the API's 10 minutes): start again.
  useEffect(() => {
    if (!hydrated || signedIn.current) return;
    if (!challenge) router.replace("/sign-in");
    else if (Date.now() - challenge.startedAt > CHALLENGE_TTL_MS) {
      clear();
      router.replace("/sign-in");
    }
  }, [hydrated, challenge, clear, router]);

  if (!hydrated || !challenge) return null;

  return (
    <OtpForm
      title="2 Step Verification"
      description={
        <>
          Please enter the OTP received to confirm your account ownership. A code has been sent to{" "}
          <span className="text-ink-muted">{maskEmail(challenge.email)}</span>
        </>
      }
      submitLabel="Submit"
      pending={verify.isPending}
      onVerify={async (code) => {
        const res = await verify.mutateAsync({ challengeToken: challenge.challengeToken, code, remember: challenge.remember });
        signedIn.current = true;
        // A temporary password (from an invite) must be replaced before anything else.
        router.replace(res.user.mustChangePassword ? "/change-password" : challenge.next);
        clear();
      }}
      onResend={async () => replaceChallengeToken(await resend.mutateAsync(challenge.challengeToken))}
    />
  );
}

/** After "Forgot password": the 6-digit code emailed to her, checked before the new-password screen. */
export function ResetCodeForm() {
  const router = useRouter();
  const hydrated = useAuthFlowHydrated();
  const email = useAuthFlowStore((s) => s.resetEmail);
  const setResetCode = useAuthFlowStore((s) => s.setResetCode);
  const request = useRequestPasswordReset();
  const check = useCheckResetCode();

  useEffect(() => {
    if (hydrated && !email) router.replace("/forgot-password");
  }, [hydrated, email, router]);

  if (!hydrated || !email) return null;

  return (
    <OtpForm
      title="Email OTP Verification"
      description={
        <>
          If <span className="text-ink-muted">{maskEmail(email)}</span> belongs to a DANG admin, we’ve sent it a 6-digit code. Enter it to
          choose a new password.
        </>
      }
      submitLabel="Verify"
      pending={check.isPending}
      onVerify={async (code) => {
        try {
          await check.mutateAsync({ email, code });
        } catch (e) {
          throw new Error(errorMessage(e, "That code didn’t work. Check the newest email and try again."));
        }
        setResetCode(code);
        router.push("/reset-password");
      }}
      onResend={async () => {
        try {
          await request.mutateAsync(email);
        } catch (e) {
          throw new Error(errorMessage(e));
        }
      }}
    />
  );
}
