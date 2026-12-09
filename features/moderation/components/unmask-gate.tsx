"use client";

import { useState } from "react";
import { AuthenticatorCodeField, TwoFactorRequired } from "@/features/auth/components/two-factor";
import { useCurrentAdmin, useVerifyMfa } from "@/features/auth/hooks/use-auth";
import { canUseMfa, errorMessage } from "@/services";

/**
 * The authenticator step every unmask goes through. The API refuses an unmask without a fresh
 * `mfaToken`, so the dialog asks for a code, trades it for a token on confirm, then unmasks.
 * Without two-factor on, it shows how to turn it on instead and stays not `ready`.
 */
export function useUnmaskGate(id: string, onLeave: () => void) {
  const admin = useCurrentAdmin().data;
  const verify = useVerifyMfa();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const enabled = admin?.twoFactorEnabled ?? false;

  const field = enabled ? (
    <AuthenticatorCodeField
      id={id}
      value={code}
      error={error}
      onChange={(v) => {
        setCode(v);
        setError(undefined);
      }}
    />
  ) : (
    <TwoFactorRequired canEnrol={canUseMfa(admin?.role)} onOpenProfile={onLeave} />
  );

  return {
    field,
    ready: enabled && /^\d{6}$/.test(code),
    verifying: verify.isPending,
    reset: () => {
      setCode("");
      setError(undefined);
    },
    /** Checks the code, then hands the short-lived token to `go`. A wrong code stays in the dialog. */
    run: (go: (mfaToken: string) => void) =>
      verify.mutate(code, {
        onSuccess: go,
        onError: (e) => {
          setError(errorMessage(e, "That code didn’t work. Enter the current one from your app."));
          setCode("");
        },
      }),
  };
}
