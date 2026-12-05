"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/services";
import { useRequestPasswordReset, useResendLoginCode, useVerifyLoginCode } from "../hooks/use-auth";
import { CHALLENGE_TTL_MS, useAuthFlowHydrated, useAuthFlowStore } from "../stores/auth-flow-store";
import { authButton } from "./auth-fields";
import { AuthCard, AuthError } from "./auth-shell";
import { OtpForm } from "./otp-form";
import { ResendCode } from "./resend-code";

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
  /** Set once the code is accepted, so clearing the challenge doesn't bounce back to /login. */
  const signedIn = useRef(false);

  // No sign-in in progress (or it is older than the API's 10 minutes): start again.
  useEffect(() => {
    if (!hydrated || signedIn.current) return;
    if (!challenge) router.replace("/login");
    else if (Date.now() - challenge.startedAt > CHALLENGE_TTL_MS) {
      clear();
      router.replace("/login");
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
        await verify.mutateAsync({ challengeToken: challenge.challengeToken, code, remember: challenge.remember });
        signedIn.current = true;
        router.replace(challenge.next);
        clear();
      }}
      onResend={async () => replaceChallengeToken(await resend.mutateAsync(challenge.challengeToken))}
    />
  );
}

/** After "Forgot password": admins get a reset link by email, not a code. */
export function CheckEmailCard() {
  const router = useRouter();
  const hydrated = useAuthFlowHydrated();
  const email = useAuthFlowStore((s) => s.resetEmail);
  const request = useRequestPasswordReset();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !email) router.replace("/forgot-password");
  }, [hydrated, email, router]);

  if (!hydrated || !email) return null;

  return (
    <AuthCard
      title="Check your email"
      description={
        <>
          If <span className="text-ink-muted">{email}</span> belongs to a DANG admin, a link to reset your password is on its way. It
          works once and expires soon.
        </>
      }
    >
      <div className="space-y-5">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-500">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <ResendCode
          label="Didn’t get the email?"
          action="Send it again"
          onResend={async () => {
            setError(null);
            try {
              await request.mutateAsync(email);
            } catch (e) {
              setError(errorMessage(e));
              throw e;
            }
          }}
        />
        <AuthError message={error} />
        <Link href="/login" className={authButton()}>
          Back to Login
        </Link>
      </div>
    </AuthCard>
  );
}
